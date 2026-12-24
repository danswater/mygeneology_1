// Command api runs the MyGeneology Go API service. It reads configuration from
// the environment and wires the packages together; nothing else.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/davidbyttow/govips/v2/vips"

	"github.com/danswater/mygeneology_1/api/internal/access"
	"github.com/danswater/mygeneology_1/api/internal/analytics"
	"github.com/danswater/mygeneology_1/api/internal/httpapi"
	"github.com/danswater/mygeneology_1/api/internal/record"
	"github.com/danswater/mygeneology_1/api/internal/shared"
)

type config struct {
	port              string
	databaseURL       string
	supabaseURL       string
	supabasePublicURL string
	secretKey         string
	jwksURL           string
	adminEmail        string
	// noSignInThrottle is SIGN_IN_THROTTLE=off, for the local end-to-end tests only.
	noSignInThrottle bool
}

// signInMinReply is the shortest time a sign-in request takes, so its timing
// does not tell who is in the family record (AD-15). It covers the Supabase
// calls a relative's link makes.
const signInMinReply = 2 * time.Second

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	if err := run(logger); err != nil {
		logger.LogAttrs(context.Background(), slog.LevelError, "api stopped", slog.String("code", "startup_failed"), slog.String("reason", err.Error()))
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	cfg, err := loadConfig()
	if err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	vips.LoggingSettings(func(_ string, level vips.LogLevel, _ string) {
		if level <= vips.LogLevelWarning {
			logger.LogAttrs(ctx, slog.LevelWarn, "libvips", slog.String("code", "vips_warning"))
		}
	}, vips.LogLevelWarning)
	if err := vips.Startup(&vips.Config{ConcurrencyLevel: 1, MaxCacheFiles: 0, MaxCacheMem: 0, MaxCacheSize: 0}); err != nil {
		return fmt.Errorf("start libvips: %w", err)
	}
	defer vips.Shutdown()

	pool, err := shared.NewPool(ctx, cfg.databaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	verifier, err := access.NewJWKSVerifier(ctx, cfg.jwksURL, cfg.supabaseURL+"/auth/v1")
	if err != nil {
		return err
	}
	httpClient := &http.Client{Timeout: 20 * time.Second}
	viewers := access.NewService(pool, verifier, cfg.adminEmail)
	auth := access.NewSupabaseAuth(cfg.supabaseURL, cfg.secretKey, httpClient)
	store := record.NewSupabaseStorage(cfg.supabaseURL, cfg.supabasePublicURL, cfg.secretKey, "person-photos", httpClient)
	removals := access.NewRemovals(viewers, access.NewAuthSessions(pool), logger)
	rec := record.NewService(pool, record.NewPhotos(store), removals)
	events := analytics.NewService(pool, rec, viewers, time.Now)
	invitations := access.NewInvitations(viewers, rec, auth, removals, events, logger)
	signIn := access.NewSignIn(auth, invitations, cfg.adminEmail, access.SignInLimits{MinReply: signInMinReply, NoThrottle: cfg.noSignInThrottle}, logger)

	handler, err := httpapi.NewServer(viewers, invitations, signIn, rec, events, logger).Handler()
	if err != nil {
		return err
	}
	server := &http.Server{
		Addr:              ":" + cfg.port,
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       2 * time.Minute,
		WriteTimeout:      2 * time.Minute,
	}
	errs := make(chan error, 1)
	go func() { errs <- server.ListenAndServe() }()
	logger.LogAttrs(ctx, slog.LevelInfo, "api listening", slog.String("port", cfg.port))

	select {
	case err := <-errs:
		if !errors.Is(err, http.ErrServerClosed) {
			return fmt.Errorf("serve: %w", err)
		}
	case <-ctx.Done():
		shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
		defer cancel()
		if err := server.Shutdown(shutdownCtx); err != nil {
			return fmt.Errorf("shut down: %w", err)
		}
	}
	return nil
}

func loadConfig() (config, error) {
	cfg := config{
		port:              envOr("PORT", "8080"),
		databaseURL:       os.Getenv("DATABASE_URL"),
		supabaseURL:       strings.TrimRight(os.Getenv("SUPABASE_URL"), "/"),
		supabasePublicURL: strings.TrimRight(os.Getenv("SUPABASE_PUBLIC_URL"), "/"),
		secretKey:         os.Getenv("SUPABASE_SECRET_KEY"),
		jwksURL:           os.Getenv("SUPABASE_JWKS_URL"),
		adminEmail:        os.Getenv("ADMIN_EMAIL"),
		noSignInThrottle:  os.Getenv("SIGN_IN_THROTTLE") == "off",
	}
	var missing []string
	for name, value := range map[string]string{
		"DATABASE_URL": cfg.databaseURL, "SUPABASE_URL": cfg.supabaseURL,
		"SUPABASE_SECRET_KEY": cfg.secretKey, "ADMIN_EMAIL": cfg.adminEmail,
	} {
		if value == "" {
			missing = append(missing, name)
		}
	}
	if len(missing) > 0 {
		return config{}, fmt.Errorf("missing environment variables: %s", strings.Join(missing, ", "))
	}
	if cfg.supabasePublicURL == "" {
		cfg.supabasePublicURL = cfg.supabaseURL
	}
	if cfg.jwksURL == "" {
		cfg.jwksURL = cfg.supabaseURL + "/auth/v1/.well-known/jwks.json"
	}
	return cfg, nil
}

func envOr(name, fallback string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return fallback
}
