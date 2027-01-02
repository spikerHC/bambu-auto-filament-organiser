"""Constants for Bambu Auto Filament Organiser."""

from __future__ import annotations

DOMAIN = "bambu_filament_organiser"
NAME = "Bambu Auto Filament Organiser"
BAMBU_DOMAIN = "bambu_lab"

STORAGE_KEY = DOMAIN
STORAGE_VERSION = 1

PLATFORMS = ["sensor", "select", "binary_sensor"]

# config entry data
CONF_BAMBU_ENTRY = "bambu_entry_id"
CONF_PRINTER_NAME = "printer_name"
CONF_ENTITIES = "entities"

# entity roles found on the Bambu Lab integration
ROLE_STATUS = "print_status"
ROLE_WEIGHT = "print_weight"
ROLE_PROGRESS = "print_progress"
ROLE_TASK = "subtask_name"
ROLE_ACTIVE_TRAY = "active_tray"
ROLE_GCODE = "gcode_file"  # optional: name of the file the printer prints (ha-bambulab sensor)
PRINTER_ROLES = (ROLE_STATUS, ROLE_WEIGHT, ROLE_PROGRESS, ROLE_TASK, ROLE_ACTIVE_TRAY)
# shown on the dashboard card only, read straight from Home Assistant by the card
DISPLAY_ROLES = (
    "remaining_time", "end_time", "nozzle_temp", "target_nozzle_temp", "bed_temp",
    "target_bed_temp", "current_layer", "total_layers", ROLE_GCODE,
    "chamber_temp", "target_chamber_temp", "left_nozzle_temp", "left_target_nozzle_temp", "right_nozzle_temp",
    "right_target_nozzle_temp", "active_nozzle", "cooling_fan_speed", "speed_profile",
)
# controls of the printer card: role -> (domain, unique id keys). They exist only when the printer accepts commands.
# Only the card uses them, when the user taps; the integration never calls the printer.
CONTROL_ROLES: dict[str, tuple[str, tuple[str, ...]]] = {
    "light": ("light", ("chamber_light", "camera_light")),  # camera_light: A1 mini
    "btn_pause": ("button", ("pause",)),
    "btn_resume": ("button", ("resume",)),
    "btn_stop": ("button", ("stop",)),
    "sel_speed": ("select", ("Speed",)),
    "set_nozzle": ("number", ("target_nozzle_temperature",)),
    "set_bed": ("number", ("target_bed_temperature",)),
    "set_chamber": ("number", ("target_chamber_temperature",)),
}
# optional pictures for the cards: role -> (domain, unique id key, also the translation key).
# cover_image = the current print. printer_camera(_image) = the printer's own camera (an image entity when
# the user switched it to one in ha-bambulab), found by itself; the card option camera_entity is separate.
ROLE_COVER = "cover_image"
PICTURE_ROLES: dict[str, tuple[str, str]] = {
    ROLE_COVER: ("image", "cover_image"),
    "printer_camera": ("camera", "camera"),
    "printer_camera_image": ("image", "p1p_camera"),
}
REQUIRED_ROLES = (ROLE_STATUS, ROLE_WEIGHT)
# tray roles are "tray:<slot>", e.g. "tray:1", "tray:2-3", "tray:ext"
TRAY_PREFIX = "tray:"

# options
CONF_LOW_THRESHOLD = "low_threshold"
CONF_NOTIFY_TARGETS = "notify_targets"
CONF_PERSISTENT = "persistent_notification"
CONF_AUTO_ASSIGN = "auto_assign"
CONF_COUNT_FAILED = "count_failed"
DEFAULT_LOW_THRESHOLD = 200
DEFAULT_PERSISTENT = True
DEFAULT_AUTO_ASSIGN = True
DEFAULT_COUNT_FAILED = True
CONF_CHECK_PRINT = "check_before_print"
DEFAULT_CHECK_PRINT = True
CONF_ENERGY_PRICE = "energy_price"
CONF_PRINTER_POWER = "printer_power"
CONF_ENERGY_SENSOR = "energy_sensor"
CONF_ENERGY_PRICE_ENTITY = "energy_price_entity"  # sensor with the current price (time-of-use and dynamic tariffs)
CONF_FM_DAILY = "fm_daily"  # look for new spools in the Bambu Filament Manager once a day
CONF_DRY_DAYS = "dry_days"  # remind to dry a spool in the AMS this many days after it was dried (0 = off)
CONF_HUMIDITY_SENSOR = "humidity_sensor"
CONF_HUMIDITY_MAX = "humidity_max"
PLATE_NAME_MAX = 40  # characters of a build plate name
DEFAULT_FM_DAILY = False
DEFAULT_DRY_DAYS = 0
CONF_3MF_DIR = "gcode_dir"  # folder with sliced .gcode.3mf files, read when the printer reports no grams ("" = off)
CONF_CAMERA = "camera_entity"  # camera or image entity shown on the card ("" = off)
CONF_SHELF_SHARED = "shared_shelf"  # shelf filters shared by all devices; only the first printer's option counts
ROLE_CAMERA = "camera"
CONF_STOCK_DAYS = "stock_check_days"  # remind to weigh spools not weighed for this many days (0 = off)
DEFAULT_STOCK_DAYS = 60
# printer maintenance: print hours between two times a task is due
MAINT_DEFAULTS = {"plate": 25, "lube": 200, "nozzle": 500}
DEFAULT_HUMIDITY_MAX = 40
DEFAULT_SHELF_SHARED = False
FM_DAILY_HOUR = 10
DEFAULT_ENERGY_PRICE = 0.20  # per kWh, in the Home Assistant currency
DEFAULT_PRINTER_POWER = 100  # W, average draw of a Bambu Lab A1 / P1 while printing PLA
CONF_POWER_SENSOR = "power_sensor"  # W of the printer plug, added up to kWh when there is no energy meter
# notification types: each can be turned off and sent to its own notify services (else CONF_NOTIFY_TARGETS)
CONF_NOTIFY_KINDS = "notify_kinds"
CONF_NOTIFY_BY_KIND = "notify_by_kind"  # options section {kind: [notify services]}
NOTIFY_KINDS = ["low", "not_enough", "print_started", "print_done", "pause_soon", "paused", "error", "empty", "unassigned", "slot", "dry", "humidity", "fm_new", "maint", "stock_check", "month_summary", "gcode"]
DEFAULT_NOTIFY_KINDS = [k for k in NOTIFY_KINDS if k not in ("print_started", "print_done", "month_summary")]
# types added later: options saved before (notify_v below NOTIFY_V) never had the choice, so they get them
NEW_KINDS = ("pause_soon", "paused", "error")
CONF_PAUSE_SOON = "pause_soon_min"  # minutes ahead a planned pause is announced
DEFAULT_PAUSE_SOON = 5
CONF_NOTIFY_V = "notify_v"
NOTIFY_V = 2
# own notification texts {"<kind>_title"/"<kind>_text": template} and the values each type can use
CONF_NOTIFY_TEXTS = "notify_texts"
NOTIFY_TEXT_VALUES = {
    "print_started": ("job", "printer", "grams", "time", "spools"),
    "print_done": ("job", "printer", "grams", "time", "cost", "spools"),
    "low": ("name", "code", "grams", "limit"),
    "pause_soon": ("job", "printer", "time", "layer", "progress"),
    "paused": ("job", "printer", "reason", "progress"),
    "error": ("job", "printer", "error", "code", "progress"),
}
# watched only for the pause and error notices: role -> (domain, unique id key); optional
ALERT_ROLES: dict[str, tuple[str, str]] = {"stage": ("sensor", "stage"), "print_error": ("binary_sensor", "print_error")}
CANCEL_CODES = ("0300_400C", "0500_400E")  # the user stopped the print: no error to report
ALERT_WAIT = 10  # seconds: short pauses stay quiet and the error can arrive after the status
# advance notice of a pause planned in the slicer
PLAN_GRACE = 300  # s: a file of the same name from an earlier print is not trusted before this, a newer one may still be downloading
PLAN_GIVE_UP = 3600  # s after the print was first seen printing: no more looking for its file
START_WAIT = 60  # seconds: name, grams, time and picture of a new print arrive one after another
START_LATE = 10  # %: a print first seen later than this is not announced as started

# printer states (lower case, from the Bambu Lab integration)
RUNNING_STATES = ("running", "pause", "prepare", "slicing", "init")
# the printer really prints; in the other running states it can still show the last print
PRINTING_STATES = ("running", "pause")
DONE_STATES = ("finish", "failed")

UNASSIGNED = "unassigned"
EXT = "ext"

# spool data
# materials by group: everyday, engineering (best in an enclosed printer), high temperature
# (needs a printer for 350 °C and more), support
MATERIAL_GROUPS: dict[str, list[str]] = {
    "basic": [
        "PLA", "PLA+", "PLA Matte", "PLA Silk", "PLA Wood", "PLA Marble", "PLA-CF", "PLA HF",
        "PETG", "PETG HF", "PETG-CF", "PCTG", "TPU",
    ],
    "tech": [
        "ABS", "ABS-GF", "ASA", "ASA-CF", "PC", "PC-CF", "PC-ABS",
        "PA", "PA-CF", "PA6-CF", "PA6-GF", "PA12-CF", "PAHT-CF", "PPA-CF",
        "PET-CF", "PPS", "PPS-CF", "PP", "PP-GF", "POM",
    ],
    "hot": ["PEEK", "PEKK", "PEI"],
    "support": ["PVA", "BVOH", "HIPS"],
}
MATERIALS = [m for group in MATERIAL_GROUPS.values() for m in group] + ["Other"]
FINISHES = ["", "matte", "silk", "wood", "marble", "stone", "galaxy", "rainbow", "neon", "clear", "dual", "tri", "gradient"]
# finishes with more than one colour: how many colours they hold
MULTI_COLOR = {"dual": 2, "tri": 3, "gradient": 3}

# well known filament brands: abbreviation used in spool codes, empty spool weight in g when known
# (measured by users on forums; everything else uses GENERIC_TARE until the user weighs one)
BRANDS: dict[str, tuple[str, float | None]] = {
    "3DJake": ("3DJ", None),
    "add:north": ("ADN", None),
    "Alzament": ("ALZ", 146),  # weighed by the author
    "AmazonBasics": ("AMB", None),
    "Amolen": ("AMO", None),
    "Anycubic": ("ANY", None),
    "Atomic Filament": ("ATO", None),
    "Azurefilm": ("AZU", None),
    "Bambu Lab": ("BL", 250),
    "ColorFabb": ("CFB", None),
    "Creality": ("CRE", None),
    "Das Filament": ("DAS", None),
    "Devil Design": ("DD", None),
    "Elegoo": ("ELE", None),
    "Eryone": ("ERY", None),
    "eSun": ("ESU", 220),
    "Extrudr": ("EXR", None),
    "Fiberlogy": ("FBL", None),
    "Filament PM": ("FPM", None),
    "Fillamentum": ("FLM", None),
    "Flashforge": ("FF", None),
    "Formfutura": ("FFU", None),
    "Geeetech": ("GEE", None),
    "Gembird": ("GEM", None),
    "Hatchbox": ("HAT", None),
    "Inland": ("INL", None),
    "Jayo": ("JAY", None),
    "Kexcelled": ("KEX", None),
    "Kingroon": ("KIN", None),
    "MatterHackers": ("MH", None),
    "Overture": ("OVE", None),
    "Plastspaw": ("PSP", None),
    "Plasty Mladeč": ("PLM", None),
    "Polymaker": ("POL", None),
    "Professional LAB": ("PLB", None),
    "Proto-pasta": ("PRP", None),
    "Prusament": ("PRU", 193),
    "Qidi Tech": ("QID", None),
    "Rosa3D": ("ROS", None),
    "Siraya Tech": ("SIR", None),
    "Snapmaker": ("SNA", None),
    "Sovol": ("SOV", None),
    "Spectrum": ("SPE", None),
    "Sunlu": ("SUN", 200),
    "Tinmorry": ("TIN", None),
    "Verbatim": ("VER", None),
    "Voxelab": ("VOX", None),
    "Ziro": ("ZIR", None),
}
DEFAULT_TARES = {name.lower(): tare for name, (_abbr, tare) in BRANDS.items() if tare} | {"bambu": 250}
GENERIC_TARE = 200

# colour distance (weighted RGB) under which two colours count as the same filament
COLOR_MATCH = 60

SIGNAL_UPDATE = f"{DOMAIN}_update"
PANEL_URL = "filament-organiser"
STATIC_URL = f"/{DOMAIN}_static"
