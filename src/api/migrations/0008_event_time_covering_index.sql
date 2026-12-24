-- The overview counts pageviews and visitors per time range. With type and person_id in the index
-- those counts are answered from it alone, without reading every event row in the range.
DROP INDEX events_site_time;
CREATE INDEX events_site_time ON events (site_id, created_at, type, person_id);
