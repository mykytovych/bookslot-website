# Test cases

## Template

| Field | Value |
|---|---|
| **ID** | TC-AREA-01 |
| **Title** | What is checked and under which condition |
| **Requirement** | REQ-... |
| **Priority** | High / Medium / Low |
| **Preconditions** | State of the system before the first step |
| **Test data** | Values used in the steps |

| # | Step | Expected result |
|---|---|---|
| 1 | | |

**Postconditions:** what to clean up

**Status:** Not run / Passed / Failed / Blocked

---

## Examples

### TC-AUTH-01 Login with valid client credentials

| Field | Value |
|---|---|
| **Requirement** | REQ-AUTH-02 |
| **Priority** | High |
| **Preconditions** | Demo data is loaded, the user is logged out |
| **Test data** | `client@bookslot.test` / `Client123!` |

| # | Step | Expected result |
|---|---|---|
| 1 | Open `/login` | The login form is shown |
| 2 | Enter the email and password | The password characters are hidden |
| 3 | Click the "Log in" button | The "My bookings" page opens, the menu contains "Log out" |

**Postconditions:** log out

**Status:** Not run

### TC-BOOK-01 A taken time cannot be booked by another client

| Field | Value |
|---|---|
| **Requirement** | REQ-BOOK-02 |
| **Priority** | High |
| **Preconditions** | Demo data is loaded; browser A is logged in as `client@bookslot.test`, browser B as `maria@bookslot.test` |
| **Test data** | Service "Haircut", master "Andrii Koval", one free time on his next working day |

| # | Step | Expected result |
|---|---|---|
| 1 | In both browsers open `/book` and choose the same service, master, date and time | The time is selected in both browsers |
| 2 | In browser A click "Book this visit" | "My bookings" opens, the new booking has the status `created` |
| 3 | In browser B click "Book this visit" | The message "This time is already booked" is shown, no booking is created |
| 4 | In browser B look at the free times | The taken time is no longer offered |

**Postconditions:** cancel the booking in browser A

**Status:** Not run

### TC-API-01 A client cannot create a service

| Field | Value |
|---|---|
| **Requirement** | REQ-AUTH-03, REQ-API-01 |
| **Priority** | High |
| **Preconditions** | Demo data is loaded, the Postman collection is imported |
| **Test data** | `{ "name": "Test service", "durationMin": 30, "price": 100 }` |

| # | Step | Expected result |
|---|---|---|
| 1 | Send `POST /api/auth/login` with client credentials | `200`, the response contains `"role": "client"` |
| 2 | Send `POST /api/services` with the test data | `403`, the error code is `FORBIDDEN` |
| 3 | Send `GET /api/services` | `200`, "Test service" is not in the list |

**Postconditions:** none

**Status:** Not run
