# Rooms dashboard

The `#rooms` route reads the live, active-room inventory from `REGIST.ROOM_BUILDING_VIEW`.

## ORDS service

- Installer: `registration_table/ords_rooms_dashboard.sql`, run as `REGIST` in APEX SQL Scripts.
- GET: `/ords/fees/rooms-dashboard/rooms/`
- Fields: `code`, `capacity`, `building_id`, `building_name`, `room_type_id`, `room_type_name`.
- The handler is read-only and exposes no `NOTE`, `NOTE_IT`, camera, or screen fields.
- ORDS pagination is supported by the client. The client requests fresh data on opening the dashboard and on manual refresh; while open, it checks the calendar month in `Asia/Amman` every minute and reloads when the month changes. A suspended tab reloads on return.

The view includes all active spaces, including records without a room type. The dashboard groups `LAB_ROOM_ID` 1 as classroom, 2 as laboratory, 3 as computer laboratory, and NULL/other as unspecified. Capacity is the sum for **all currently displayed spaces**, including unspecified ones with a recorded capacity.

## Verification on 2026-12-01

The live ORDS response returned 424 records in one page: 209 classrooms, 99 laboratories, 48 computer laboratories, and 68 unspecified. The recorded capacity summed to 19,444. These are a dated snapshot, not fixed expected values; compare the current API against the view after future room changes.

No room inventory CSV or student reports belong in the GitHub repository. The local browser preview used a temporary, ignored CSV outside the tracked source. The APEX loader in `public/apex-loader.js` includes the new dashboard CSS and hash route.
