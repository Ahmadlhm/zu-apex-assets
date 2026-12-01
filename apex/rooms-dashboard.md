# Rooms dashboard

The `#rooms` route reads the live, active-room inventory from `REGIST.ROOM_BUILDING_VIEW`.

## ORDS service

- Installer: `registration_table/ords_rooms_dashboard.sql`, run as `REGIST` in APEX SQL Scripts.
- GET: `/ords/fees/rooms-dashboard/rooms/`
- Fields: `code`, `capacity`, `building_id`, `building_name`, `room_type_id`, `room_type_name`, `screen_type_id`, `screen_type_name`, `camera`, `data_show`.
- The handler is read-only and does not expose `NOTE` or `NOTE_IT`.
- ORDS pagination is supported by the client. The client requests fresh data on opening the dashboard and on manual refresh; while open, it checks the calendar month in `Asia/Amman` every minute and reloads when the month changes. A suspended tab reloads on return.

The view includes all active spaces, including records without a room type. The dashboard groups `LAB_ROOM_ID` 1 as classroom, 2 as laboratory, 3 as computer laboratory, and NULL/other as unspecified. Capacity is the sum for **all currently displayed spaces**, including unspecified ones with a recorded capacity.

The room directory shows code, building, category, and capacity. Selecting a room opens compact equipment details: screen type (`لا يوجد` when `SCREEN_TYPE_ID = 0` or the description is blank/`0`), camera status (1, 0, or NULL), and `Data Show` (`يوجد` for 1, `لا يوجد` for 0 or NULL). Space and equipment counts share a compact grid and are calculated from the currently filtered rooms. The client requires these fields in the ORDS response so an older handler cannot silently mislabel equipment.

## Verification on 2026-12-01

The live ORDS response returned 424 records in one page: 209 classrooms, 99 laboratories, 48 computer laboratories, and 68 unspecified. The recorded capacity summed to 19,444. After the equipment update, 93 rooms had a screen type, 218 had `CAMERA = 1`, and 149 had `DATA_SHOW = 1`; these counts matched the downloaded view snapshot. These are dated snapshots, not fixed expected values; compare the current API against the view after future room changes.

No room inventory CSV or student reports belong in the GitHub repository. The local browser preview used a temporary, ignored CSV outside the tracked source. The APEX loader in `public/apex-loader.js` includes the new dashboard CSS and hash route.
