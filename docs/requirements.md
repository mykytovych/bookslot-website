# BookSlot requirements

Each requirement has a stable ID. Test cases, checklists and bug reports refer to these IDs.

Terms: **guest** is a visitor who is not logged in, **client** and **admin** are user roles,
**active booking** is any booking that is not cancelled. All dates and times are local to the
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
1. A guest can see services, masters and free time only. Other actions return `401`.
2. A client can see and change only their own bookings. Another client's booking returns `403`.
3. Admin actions return `403` for a client.
4. An admin cannot create bookings (`403`).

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
2. A time is offered only if the whole visit fits into working hours and does not overlap an active booking.
3. Past times and days off have no free time.

## Bookings

### REQ-BOOK-01 Create a booking
Acceptance criteria:
1. A client chooses a service, a master, a date and a free time.
2. The new booking has the status `created` and keeps the price at the moment of booking.
3. The visit must fit into the master's working hours, otherwise `409`.
4. The start time must be a multiple of 30 minutes, otherwise `400`.

### REQ-BOOK-02 No double booking
Acceptance criteria:
1. A master cannot have two active bookings that overlap, even partly. The second request returns `409`.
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
4. The service, master, duration and price stay the same.
5. A late change returns `409` and the booking is not changed.

### REQ-BOOK-05 Cancel
Acceptance criteria:
1. A client can cancel their own active booking no later than 2 hours before it starts. Exactly 2 hours is allowed.
2. The admin can cancel any active booking until it starts.
3. A cancelled booking cannot be changed (`409`).

### REQ-BOOK-06 View bookings
Acceptance criteria:
1. A client sees only their own bookings.
2. The admin sees all bookings with client contacts.

## API and interface

### REQ-API-01 Errors
Acceptance criteria:
1. Every error is JSON: `{ "error": { "code", "message", "details" } }`. `details` is present for validation errors.
2. Status codes: `200` success, `201` created, `204` no content, `400` invalid data, `401` not logged in,
   `403` no access, `404` not found, `409` conflict with a business rule.

### REQ-UI-01 Responsive layout
Acceptance criteria:
1. Pages are usable from 320 px wide without horizontal scrolling.

### REQ-UI-02 Form errors
Acceptance criteria:
1. A validation error is shown next to its field, and the entered data stays in the form.

## Out of scope

- Payments, email and SMS notifications, password recovery.
- Editing masters and working hours in the interface: they come from the demo data.
- A limit on how far ahead a visit can be booked.
- A check that one client does not book two masters for the same time.
