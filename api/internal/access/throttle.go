package access

import (
	"sync"
	"time"
)

// Sign-in link limits per address: one a minute and five an hour, and sixty an
// hour in all. They keep a stranger who knows a relative's address from
// filling that inbox or using up the project's email allowance, which the
// admin's invitations share (AD-15). One family stays far below them.
//
// Accepted risk (owner decision, 2026-12-24): anyone who knows an address,
// the admin's included, can use up its five links and block it for up to an
// hour. The reply is the same 202, so the person sees only "Check your email".
const (
	throttleGap       = time.Minute
	throttleWindow    = time.Hour
	throttlePerWindow = 5
	throttleAll       = 60
)

// sendThrottle counts the sign-in links sent per address. It is kept in memory
// per instance, which is enough for one family: an address is counted only
// after it is known to be the admin's or a relative's, so it holds at most one
// entry per relative.
type sendThrottle struct {
	mu        sync.Mutex
	now       func() time.Time
	byAddress map[string][]time.Time
	all       []time.Time
}

func newSendThrottle(now func() time.Time) *sendThrottle {
	return &sendThrottle{now: now, byAddress: map[string][]time.Time{}}
}

// allow reports whether a link may go to email now, and counts it if so.
// shared counts it toward the limit for all addresses too; the admin's
// address is not shared, so that limit never stops her.
func (t *sendThrottle) allow(email string, shared bool) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	now := t.now()
	t.forget(now)
	sent := t.byAddress[email]
	if (shared && len(t.all) >= throttleAll) || len(sent) >= throttlePerWindow {
		return false
	}
	if len(sent) > 0 && now.Sub(sent[len(sent)-1]) < throttleGap {
		return false
	}
	t.byAddress[email] = append(sent, now)
	if shared {
		t.all = append(t.all, now)
	}
	return true
}

// release gives back the last slot allow counted for email, after its send
// failed.
func (t *sendThrottle) release(email string, shared bool) {
	t.mu.Lock()
	defer t.mu.Unlock()
	sent := t.byAddress[email]
	if len(sent) == 0 {
		return
	}
	at := sent[len(sent)-1]
	if sent = sent[:len(sent)-1]; len(sent) == 0 {
		delete(t.byAddress, email)
	} else {
		t.byAddress[email] = sent
	}
	if !shared {
		return
	}
	for i := len(t.all) - 1; i >= 0; i-- {
		if t.all[i].Equal(at) {
			t.all = append(t.all[:i], t.all[i+1:]...)
			return
		}
	}
}

// forget drops sends older than the window.
func (t *sendThrottle) forget(now time.Time) {
	since := now.Add(-throttleWindow)
	t.all = recent(t.all, since)
	for email, sent := range t.byAddress {
		if sent = recent(sent, since); len(sent) == 0 {
			delete(t.byAddress, email)
		} else {
			t.byAddress[email] = sent
		}
	}
}

// recent keeps the times after since; times are in sending order.
func recent(times []time.Time, since time.Time) []time.Time {
	for i, at := range times {
		if at.After(since) {
			return times[i:]
		}
	}
	return nil
}
