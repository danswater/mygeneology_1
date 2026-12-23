package shared

import (
	"errors"
	"net/http"
)

// Error codes returned in { "error": { "code", "message", "details"? } }.
const (
	CodeNotFound            = "not_found"
	CodeInvalidField        = "invalid_field"
	CodePossibleDuplicate   = "possible_duplicate"
	CodeYoungParent         = "young_parent"
	CodeOwnAncestor         = "own_ancestor"
	CodeDeathBeforeBirth    = "death_before_birth"
	CodePhotoRefused        = "photo_refused"
	CodeEmailInUse          = "email_in_use"
	CodeEmailNotSent        = "email_not_sent"
	CodeDatabaseUnavailable = "database_unavailable"
	CodeInternal            = "internal"
)

// Error is an error the API returns to the caller as-is. Its message is plain
// text for the web service; it never holds a token and is never logged.
type Error struct {
	Status  int
	Code    string
	Message string
	Details map[string]any
}

func (e *Error) Error() string { return e.Code }

// ErrNotFound covers a missing person, a forbidden call and an unknown viewer:
// the caller cannot tell them apart.
var ErrNotFound = &Error{Status: http.StatusNotFound, Code: CodeNotFound, Message: "Not found."}

// ErrDatabaseUnavailable means the database could not be reached (E01-REQ-32).
var ErrDatabaseUnavailable = &Error{
	Status:  http.StatusServiceUnavailable,
	Code:    CodeDatabaseUnavailable,
	Message: "MyGeneology is resting. Try again in a few minutes.",
}

// InvalidField reports a missing or invalid field, named by its JSON path such
// as "firstName" or "birth.month".
func InvalidField(field, message string) *Error {
	return &Error{
		Status:  http.StatusUnprocessableEntity,
		Code:    CodeInvalidField,
		Message: message,
		Details: map[string]any{"field": field},
	}
}

// AsError returns the API error inside err, if any.
func AsError(err error) (*Error, bool) {
	var apiErr *Error
	if errors.As(err, &apiErr) {
		return apiErr, true
	}
	return nil, false
}
