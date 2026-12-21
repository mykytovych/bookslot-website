# BookSlot requirements

Each requirement has a stable ID. Test cases, checklists and bug reports refer to these IDs.

Terms: **guest** is a visitor who is not logged in, **client** and **admin** are user roles,
**active booking** is a
booking with the status `created` or `confirmed`. All dates and times are local to the
barbershop (Europe/Kyiv).

## Accounts and access

### REQ-AUTH-01 Registration
A guest can create a client account with a name, email, phone and password.

Acceptance criteria:
1. Name is 2-50 characters, spaces at the ends are ignored.
2. Email has a valid format, is unique and is not case-sensitive.
3. Phone has the format `+380XXXXXXXXX`.
4. Password is 8-72 characters with at least one letter and one digit.
5. After registration the user is logged in with the `client` role. A role sent in the request is ignored.
6. Invalid data returns `400` with a list of all invalid fields, a taken email returns `409`.

### REQ-AUTH-02 Login and logout
Acceptance criteria:
1. A user logs in with an email and a password.
2. A wrong email and a wrong password give the same `401` message.
3. The session lasts 7 days or until logout.
4. After logout the old session no longer works.

### REQ-AUTH-03 Roles
Acceptance criteria:
1. A guest can see services, masters and free time and can prepare a booking. Other actions return `401`.
2. A client can see and change only their own bookings. Another client's booking returns `403`.
3. Admin actions return `403` for a client.
4. An admin cannot create bookings (`403`).

### REQ-AUTH-05 Return after login
Acceptance criteria:
1. A guest who confirms a prepared booking, or opens a page for users only, is sent to the login page.
2. After login or registration the user returns to that page. The chosen service, master, date and time are kept.
3. A return address on another website is ignored.

### REQ-AUTH-04 Password storage
Acceptance criteria:
1. Only a salted password hash is stored in the database.
2. No API response contains a password or its hash.

## Services, masters and schedule

### REQ-SRV-01 Service list
Acceptance criteria:
1. Everyone can see the name, description, duration and price of each visible service.
2. Hidden services are shown only to the admin.

### REQ-SRV-02 Service management
The admin can add, edit, hide and show services.

Acceptance criteria:
1. Name is 2-60 characters and unique; description is up to 300 characters.
2. Duration is a whole number from 15 to 240 minutes; price is a whole number from 0 to 100000 UAH.
3. Deleting a service hides it. Existing bookings keep it.
4. A hidden service cannot be booked.
5. Changing the price or duration does not affect existing bookings.

### REQ-SCH-01 Masters and working hours
Acceptance criteria:
1. Everyone can see each master and their working hours for every day of the week.
2. Every master provides every service.

### REQ-SCH-02 Free time
Acceptance criteria:
1. Free times are offered in 30-minute steps from the start of the working day.
2. A time is offered only if the whole visit fits into working hours and does not overlap a booking that is not cancelled.
3. Past times and days off have no free time.
4. The home page shows the nearest free time of every master for the first service, up to two weeks ahead. Choosing it opens the booking page with this time selected.

## Bookings

### REQ-BOOK-01 Create a booking
Acceptance criteria:
1. A client chooses a service, a master, a date and a free time.
2. The new booking has the status `created` and keeps the price at the moment of booking.
3. The visit must fit into the master's working hours, otherwise `409`.
4. The start time must be a multiple of 30 minutes, otherwise `400`.

### REQ-BOOK-02 No double booking
Acceptance criteria:
1. A master cannot have two bookings that overlap, even partly, unless one of them is cancelled. The second request returns `409`.
2. A visit can start exactly when the previous one ends.
3. If several requests for one time arrive together, only one succeeds.
4. The time of a cancelled booking becomes free.

### REQ-BOOK-03 No booking in the past
Acceptance criteria:
1. A booking cannot be created at, or moved to, a time that has already come (`400`).

### REQ-BOOK-04 Reschedule
Acceptance criteria:
1. A client can move their own active booking no later than 2 hours before it starts. Exactly 2 hours is allowed.
2. The admin can move any active booking until it starts.
3. The new time follows REQ-BOOK-01, REQ-BOOK-02 and REQ-BOOK-03.
4. The service, master, duration, price and promo code stay the same.
5. A late change returns `409` and the booking is not changed.
6. After moving, the booking has the status `created` and must be confirmed again.

### REQ-BOOK-05 Cancel
Acceptance criteria:
1. A client can cancel their own active booking no later than 2 hours before it starts. Exactly 2 hours is allowed.
2. The admin can cancel any active booking until it starts.
3. A completed or cancelled booking cannot be moved or cancelled (`409`).

### REQ-BOOK-06 View bookings
Acceptance criteria:
1. A client sees only their own bookings.
2. The admin sees all bookings with client contacts.
3. The client sees the nearest future active booking separately, above the list.
4. "Book again" on a completed or cancelled booking opens the booking page with the same service and master.

### REQ-BOOK-07 Statuses
Every booking has one status: `created`, `confirmed`, `completed` or `cancelled`.

| From | Allowed to |
|---|---|
| `created` | `confirmed`, `cancelled` |
| `confirmed` | `completed`, `cancelled` |
| `completed` | none |
| `cancelled` | none |

Acceptance criteria:
1. Only the admin can confirm and complete bookings. Cancelling follows REQ-BOOK-05.
2. Any other change, including a change to the same status, returns `409`.
3. A booking can be completed only after the visit starts.
4. A booking can be confirmed before and after the visit starts.
5. Moving a confirmed booking returns it to `created` (REQ-BOOK-04).

### REQ-BOOK-08 Search, filters and pages
Acceptance criteria:
1. The list can be filtered by status, master, service, first date and last date. Both dates are included.
2. Search finds a part of the client name, email, phone, master or service name. Letter case does not matter, including Cyrillic.
3. Filters and search work together: a booking must match all of them.
4. A page contains 10 bookings by default and 50 at most. The latest visits are first.
5. The response contains `page`, `limit`, `total` and `totalPages`. A page after the last one is empty.
6. Invalid values, or a first date later than the last date, return `400`.
7. A client searches only their own bookings.

### REQ-BOOK-09 Day view
Acceptance criteria:
1. The admin sees one day as a timeline with a column for every master. Time outside working hours is marked.
2. Cancelled bookings are not on the timeline.
3. The page shows the number of visits, of visits waiting for confirmation and of cancelled ones, and the total final price of visits that are not cancelled.
4. Choosing a visit opens its details with the actions allowed for its status (REQ-BOOK-07).

## Promo codes

### REQ-PROMO-01 Promo code management
The admin can add and disable promo codes and see how many times each one was used.

Acceptance criteria:
1. A code is 3-20 Latin letters and digits, unique and not case-sensitive.
2. The discount is a whole number from 1 to 100 percent.
3. The last day is today or later. The code works until the end of that day.
4. The maximum number of uses is a whole number from 1 to 100000.
5. A disabled code cannot be used or enabled again. Existing bookings keep the discount.

### REQ-PROMO-02 Using a promo code
Acceptance criteria:
1. A client can enter one promo code while booking and see the new price before booking.
2. The final price is rounded to a whole hryvnia. The booking keeps the original price, the code and the final price.
3. An unknown or disabled code returns `404`, an expired or used up code returns `409`. The booking is not created.
4. Checking a code does not use it up.
5. One client can use the same code several times while the limit allows it.

### REQ-PROMO-03 Usage limit
Acceptance criteria:
1. Every booking with the code that is not cancelled counts as one use.
2. Cancelling a booking gives its use back.
3. If several requests compete for the last use, only one succeeds.

## Profile

### REQ-PROF-01 Personal data
Acceptance criteria:
1. A logged-in user can change their name and phone. The rules are the same as in REQ-AUTH-01.
2. The email and role cannot be changed.

### REQ-PROF-02 Photo
Acceptance criteria:
1. A user can upload, replace and delete one photo.
2. JPG and PNG are accepted. The type is detected by the file content, not by its name; other files return `415`.
3. A file of exactly 2 MB (2,097,152 bytes) is accepted, a larger one returns `413`.
4. After a failed upload the previous photo stays.
5. Only the owner can see the photo.

## API and interface

### REQ-API-01 Errors
Acceptance criteria:
1. Every error is JSON: `{ "error": { "code", "message", "details" } }`. `details` is present for validation errors.
2. Status codes: `200` success, `201` created, `204` no content, `400` invalid data, `401` not logged in,
   `403` no access, `404` not found, `409` conflict with a business rule, `413` file is too large,
   `415` file type is not supported.

### REQ-API-02 API documentation
Acceptance criteria:
1. Swagger UI at `/api-docs` describes every endpoint and can send requests to the running app.

### REQ-UI-01 Responsive layout
Acceptance criteria:
1. Pages are usable from 320 px wide without horizontal scrolling. Only the list of days and the day timeline may scroll inside themselves.

### REQ-UI-02 Form errors
Acceptance criteria:
1. A validation error is shown next to its field, and the entered data stays in the form.

### REQ-UI-03 Confirmation
Acceptance criteria:
1. Cancelling a booking and disabling a promo code must be confirmed in a dialog. "Go back" changes nothing.

## Out of scope

- Payments, email and SMS notifications, password recovery.
- Editing masters and working hours in the interface: they come from the demo data.
- A limit on how far ahead a visit can be booked.
- A check that one client does not book two masters for the same time.
