package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"github.com/danswater/mygeneology_1/api/internal/shared"
)

type errorBody struct {
	Error errorPayload `json:"error"`
}

type errorPayload struct {
	Code    string         `json:"code"`
	Message string         `json:"message"`
	Details map[string]any `json:"details,omitempty"`
}

// writeError turns any error into the one API error shape. Unknown errors
// become a 500 with no detail; logs carry the request id and code only.
func (s *Server) writeError(w http.ResponseWriter, r *http.Request, err error) {
	apiErr, ok := shared.AsError(err)
	if errors.Is(err, shared.ErrDatabaseUnavailable) {
		apiErr, ok = shared.ErrDatabaseUnavailable, true
	}
	if !ok {
		apiErr = &shared.Error{Status: http.StatusInternalServerError, Code: shared.CodeInternal, Message: "Something went wrong."}
	}
	level := slog.LevelInfo
	if apiErr.Status >= 500 {
		level = slog.LevelError
	}
	attrs := []slog.Attr{
		slog.String("requestId", requestID(r.Context())),
		slog.String("code", apiErr.Code),
		slog.Int("status", apiErr.Status),
	}
	if state := shared.SQLState(err); state != "" {
		attrs = append(attrs, slog.String("sqlState", state))
	}
	s.logger.LogAttrs(r.Context(), level, "request refused", attrs...)
	writeJSON(w, apiErr.Status, errorBody{Error: errorPayload{Code: apiErr.Code, Message: apiErr.Message, Details: apiErr.Details}})
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
