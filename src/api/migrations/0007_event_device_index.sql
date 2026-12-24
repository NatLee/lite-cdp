-- Deleting a device sets events.device_id to NULL; without this index SQLite scans every event per device.
CREATE INDEX events_device ON events(device_id);
