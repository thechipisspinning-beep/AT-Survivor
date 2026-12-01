extends TestCase

var _cal: CalendarConfig


func before_each() -> void:
	_cal = load("res://data/config/calendar.tres") as CalendarConfig


func test_calendar_resource_matches_decision_e08() -> void:
	assert_eq(_cal.days_per_year(), 24)
	assert_eq(_cal.ticks_per_year(), 24 * 1440)
	assert_almost_eq(_cal.ticks_per_real_second(), 2.4)


func test_new_game_starts_at_six_on_first_day() -> void:
	var c: SimClock = SimClock.new(_cal)
	assert_eq(c.year(), 1)
	assert_eq(c.season(), SimClock.Season.SPRING)
	assert_eq(c.day_of_season(), 1)
	assert_eq(c.hour(), 6)
	assert_eq(c.minute(), 0)


func test_one_real_day_at_normal_speed_is_exactly_one_game_day() -> void:
	var c: SimClock = SimClock.new(_cal, 0)
	var total: int = 0
	# Frame irregolari: il totale non deve dipendere dalla durata dei frame.
	var frames: PackedFloat32Array = [0.016, 0.033, 0.007, 0.1, 0.016]
	var elapsed: float = 0.0
	var i: int = 0
	while elapsed < 600.0 - 0.0001:
		var d: float = minf(frames[i % frames.size()], 600.0 - elapsed)
		elapsed += d
		total += c.advance(d)
		i += 1
	assert_true(absi(total - 1440) <= 1, "tick in un giorno reale: %d" % total)


func test_pause_and_speeds() -> void:
	var c: SimClock = SimClock.new(_cal, 0)
	assert_true(c.set_speed_index(0))
	assert_eq(c.advance(10.0), 0, "in pausa")
	assert_true(c.set_speed_index(3))
	assert_eq(c.get_speed(), 10)
	assert_eq(c.advance(1.0), 24, "10× = 24 tick al secondo")
	assert_false(c.set_speed_index(9))
	assert_eq(c.get_speed(), 10)


func test_ticks_beyond_frame_limit_are_carried_over_not_lost() -> void:
	var c: SimClock = SimClock.new(_cal, 0)
	c.set_speed_index(3)
	var first: int = c.advance(10.0)  # 240 tick dovuti
	assert_eq(first, _cal.max_ticks_per_frame)
	assert_eq(c.get_backlog(), 240 - _cal.max_ticks_per_frame)
	var total: int = first
	for i: int in 10:
		total += c.advance(0.0)
	assert_eq(total, 240)
	assert_eq(c.tick, 240)


func test_date_rollover() -> void:
	var c: SimClock = SimClock.new(_cal, 0)
	c.tick = 1440 * 6 - 1
	assert_eq(c.season(), SimClock.Season.SPRING)
	assert_eq(c.day_of_season(), 6)
	assert_eq(c.hour(), 23)
	c.tick += 1
	assert_eq(c.season(), SimClock.Season.SUMMER)
	assert_eq(c.day_of_season(), 1)
	c.tick = _cal.ticks_per_year()
	assert_eq(c.year(), 2)
	assert_eq(c.season(), SimClock.Season.SPRING)
	assert_almost_eq(c.year_progress(), 0.0)


func test_save_round_trip() -> void:
	var c: SimClock = SimClock.new(_cal)
	c.set_speed_index(2)
	c.advance(7.77)
	var copy: SimClock = SimClock.from_dict(JSON.parse_string(JSON.stringify(c.to_dict())) as Dictionary, _cal)
	assert_eq(copy.tick, c.tick)
	assert_eq(copy.get_speed(), 3)
	# Continuano identici.
	assert_eq(copy.advance(1.234), c.advance(1.234))
	assert_eq(copy.tick, c.tick)
