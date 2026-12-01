-- Install in the REGIST schema through APEX SQL Scripts.
-- Read-only inventory from ROOM_BUILDING_VIEW; no room rows are changed.
-- The view itself limits the result to ACTIVE = 1. Publish only the fields
-- needed for the dashboard: room code, capacity, building, room type and
-- requested presentation equipment. Internal notes remain excluded.
DECLARE
  v_schema VARCHAR2(128) := SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA');
  v_view_count PLS_INTEGER;
BEGIN
  IF v_schema <> 'REGIST' THEN
    RAISE_APPLICATION_ERROR(-20001, 'Select REGIST as the parsing schema.');
  END IF;

  SELECT COUNT(*) INTO v_view_count
    FROM ALL_VIEWS WHERE OWNER = v_schema AND VIEW_NAME = 'ROOM_BUILDING_VIEW';
  IF v_view_count <> 1 THEN
    RAISE_APPLICATION_ERROR(-20002, 'ROOM_BUILDING_VIEW is unavailable in REGIST.');
  END IF;

  ORDS.DEFINE_MODULE(
    p_module_name => 'zu.rooms.dashboard',
    p_base_path => '/rooms-dashboard/',
    p_items_per_page => 500,
    p_status => 'PUBLISHED',
    p_comments => 'Active classroom and laboratory inventory from REGIST.ROOM_BUILDING_VIEW'
  );
  ORDS.DEFINE_TEMPLATE(p_module_name => 'zu.rooms.dashboard', p_pattern => 'rooms/');
  ORDS.DEFINE_HANDLER(
    p_module_name => 'zu.rooms.dashboard',
    p_pattern => 'rooms/',
    p_method => 'GET',
    p_source_type => ORDS.source_type_collection_feed,
    p_items_per_page => 500,
    p_source => q'~
      SELECT CODE AS code,
             CAPACITY AS capacity,
             ZU_BUILDING_ID AS building_id,
             BUILD_DESC AS building_name,
             LAB_ROOM_ID AS room_type_id,
             LAB_ROOM_DESC AS room_type_name,
             SCREEN_TYPE_ID AS screen_type_id,
             SCREEN_DESC AS screen_type_name,
             CAMERA AS camera,
             DATA_SHOW AS data_show
      FROM ROOM_BUILDING_VIEW
      ORDER BY ZU_BUILDING_ID NULLS LAST, CODE
    ~'
  );
  COMMIT;
  DBMS_OUTPUT.PUT_LINE('REGIST rooms endpoint: /ords/fees/rooms-dashboard/rooms/');
END;
/
