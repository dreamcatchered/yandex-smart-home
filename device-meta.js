// Сопоставление типов устройств Яндекс Умного дома с MDI-иконками.
// Источник типов: https://yandex.ru/dev/dialogs/smart-home/doc/concepts/device-types.html
// + специфичные типы Яндекса (yandex.station.*) которых нет в офиц. доке, но есть в API.

const DEVICE_TYPE_ICON = {
  // === Свет ===
  "devices.types.light":              "lightbulb",
  "devices.types.light.lamp":         "lampDesk",
  "devices.types.light.ceiling":      "lampCeiling",
  "devices.types.light.strip":        "ledStrip",

  // === Розетки и выключатели ===
  "devices.types.socket":             "plug",
  "devices.types.switch":             "toggleSwitch",
  "devices.types.switch.relay":       "relay",

  // === Климат ===
  "devices.types.thermostat":         "thermometer",
  "devices.types.thermostat.ac":      "airConditioner",
  "devices.types.humidifier":         "humidifier",
  "devices.types.purifier":           "airPurifier",
  "devices.types.ventilation":        "fan",
  "devices.types.ventilation.fan":    "fan",

  // === Бытовая ===
  "devices.types.vacuum_cleaner":     "vacuum",
  "devices.types.washing_machine":    "washingMachine",
  "devices.types.iron":               "iron",
  "devices.types.dishwasher":         "dishwasher",

  // === Кухня ===
  "devices.types.cooking":            "potMix",
  "devices.types.cooking.kettle":     "kettle",
  "devices.types.cooking.coffee_maker": "coffeeMaker",
  "devices.types.cooking.multicooker": "potMix",

  // === Открытие/закрытие ===
  "devices.types.openable":           "door",
  "devices.types.openable.curtain":   "curtains",
  "devices.types.openable.valve":     "valve",
  "devices.types.openable.door_lock": "lock",

  // === Медиа ===
  "devices.types.media_device":         "tv",
  "devices.types.media_device.tv":      "tv",
  "devices.types.media_device.tv_box":  "tvBox",
  "devices.types.media_device.receiver": "receiver",
  "devices.types.camera":             "camera",

  // === Яндекс-колонки (специфика Яндекса, не в офиц. doc) ===
  "devices.types.smart_speaker":                            "speakerWireless",
  "devices.types.smart_speaker.yandex.station":             "yandexStation",
  "devices.types.smart_speaker.yandex.station.lite":        "speakerMini",
  "devices.types.smart_speaker.yandex.station.micro":       "speakerMini",
  "devices.types.smart_speaker.yandex.station.mini":        "speakerMini",
  "devices.types.smart_speaker.yandex.station.mini_2":      "speakerMini",
  "devices.types.smart_speaker.yandex.station.midi":        "speakerBox",
  "devices.types.smart_speaker.yandex.station.max":         "yandexStation",
  "devices.types.smart_speaker.yandex.station.max_2":       "yandexStation",
  "devices.types.smart_speaker.yandex.station.duo_max":     "speakerBox",
  "devices.types.smart_speaker.yandex.station.2":           "yandexStation",
  "devices.types.smart_speaker.yandex.station.station_2":   "yandexStation",
  "devices.types.smart_speaker.yandex.module":              "tvBox",
  "devices.types.smart_speaker.yandex.module_2":            "tvBox",
  "devices.types.smart_speaker.yandex.modul":               "tvBox",

  // === Датчики ===
  "devices.types.sensor":               "motionDetector",
  "devices.types.sensor.button":        "buttonSensor",
  "devices.types.sensor.climate":       "thermometer",
  "devices.types.sensor.gas":           "fire",
  "devices.types.sensor.illumination":  "light",
  "devices.types.sensor.motion":        "motionSensor",
  "devices.types.sensor.open":          "doorOpen",
  "devices.types.sensor.smoke":         "smokeAlarm",
  "devices.types.sensor.vibration":     "vibration",
  "devices.types.sensor.water_leak":    "waterLeak",

  // === Счётчики ===
  "devices.types.smart_meter":              "meter",
  "devices.types.smart_meter.cold_water":   "drop",
  "devices.types.smart_meter.hot_water":    "drop",
  "devices.types.smart_meter.electricity":  "bolt",
  "devices.types.smart_meter.gas":          "fire",
  "devices.types.smart_meter.heat":         "fire",

  // === Животные ===
  "devices.types.pet_feeder":           "paw",
  "devices.types.pet_drinking_fountain": "drop",

  // === Остальное ===
  "devices.types.other":                "package",
};

function getDeviceIcon(type, opts = {}) {
  const name = DEVICE_TYPE_ICON[type] || "package";
  return icon(name, opts);
}

// === Подписи типов ===
const DEVICE_TYPE_LABEL = {
  "devices.types.light":              "Лампа",
  "devices.types.light.lamp":         "Настольная лампа",
  "devices.types.light.ceiling":      "Люстра",
  "devices.types.light.strip":        "Светодиодная лента",
  "devices.types.socket":             "Розетка",
  "devices.types.switch":             "Выключатель",
  "devices.types.switch.relay":       "Реле",
  "devices.types.thermostat":         "Термостат",
  "devices.types.thermostat.ac":      "Кондиционер",
  "devices.types.humidifier":         "Увлажнитель",
  "devices.types.purifier":           "Очиститель воздуха",
  "devices.types.ventilation":        "Вентиляция",
  "devices.types.ventilation.fan":    "Вентилятор",
  "devices.types.vacuum_cleaner":     "Робот-пылесос",
  "devices.types.washing_machine":    "Стиральная машина",
  "devices.types.iron":               "Утюг",
  "devices.types.dishwasher":         "Посудомойка",
  "devices.types.cooking":            "Кухонная техника",
  "devices.types.cooking.kettle":     "Чайник",
  "devices.types.cooking.coffee_maker": "Кофемашина",
  "devices.types.cooking.multicooker": "Мультиварка",
  "devices.types.openable":           "Дверь",
  "devices.types.openable.curtain":   "Шторы",
  "devices.types.openable.valve":     "Кран",
  "devices.types.openable.door_lock": "Замок",
  "devices.types.media_device":       "Медиа",
  "devices.types.media_device.tv":    "Телевизор",
  "devices.types.media_device.tv_box": "ТВ-приставка",
  "devices.types.media_device.receiver": "Ресивер",
  "devices.types.camera":             "Камера",
  "devices.types.smart_speaker":                            "Умная колонка",
  "devices.types.smart_speaker.yandex.station":             "Яндекс Станция",
  "devices.types.smart_speaker.yandex.station.lite":        "Станция Лайт",
  "devices.types.smart_speaker.yandex.station.micro":       "Станция Мини (Micro)",
  "devices.types.smart_speaker.yandex.station.mini":        "Станция Мини",
  "devices.types.smart_speaker.yandex.station.mini_2":      "Станция Мини 2",
  "devices.types.smart_speaker.yandex.station.midi":        "Станция Миди",
  "devices.types.smart_speaker.yandex.station.max":         "Станция Макс",
  "devices.types.smart_speaker.yandex.station.max_2":       "Станция Макс 2",
  "devices.types.smart_speaker.yandex.station.duo_max":     "Станция Дуо Макс",
  "devices.types.smart_speaker.yandex.station.2":           "Станция 2",
  "devices.types.smart_speaker.yandex.station.station_2":   "Станция 2",
  "devices.types.smart_speaker.yandex.module":              "Яндекс Модуль",
  "devices.types.smart_speaker.yandex.module_2":            "Яндекс Модуль 2",
  "devices.types.smart_speaker.yandex.modul":               "Яндекс Модуль",
  "devices.types.sensor":               "Датчик",
  "devices.types.sensor.button":        "Умная кнопка",
  "devices.types.sensor.climate":       "Датчик климата",
  "devices.types.sensor.gas":           "Датчик газа",
  "devices.types.sensor.illumination":  "Датчик освещённости",
  "devices.types.sensor.motion":        "Датчик движения",
  "devices.types.sensor.open":          "Датчик открытия",
  "devices.types.sensor.smoke":         "Датчик дыма",
  "devices.types.sensor.vibration":     "Датчик вибрации",
  "devices.types.sensor.water_leak":    "Датчик протечки",
  "devices.types.smart_meter":              "Счётчик",
  "devices.types.smart_meter.cold_water":   "Холодная вода",
  "devices.types.smart_meter.hot_water":    "Горячая вода",
  "devices.types.smart_meter.electricity":  "Электричество",
  "devices.types.smart_meter.gas":          "Газ",
  "devices.types.smart_meter.heat":         "Тепло",
  "devices.types.pet_feeder":           "Кормушка",
  "devices.types.pet_drinking_fountain": "Поилка",
  "devices.types.other":                "Устройство",
};

function getDeviceTypeLabel(type) {
  return DEVICE_TYPE_LABEL[type] || type.replace("devices.types.", "");
}

function isMediaDevice(type) {
  return (
    type === "devices.types.media_device" ||
    type === "devices.types.media_device.tv" ||
    type === "devices.types.media_device.tv_box" ||
    type === "devices.types.media_device.receiver"
  );
}
