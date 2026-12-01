extends TestCase


func test_noon_bright_midnight_dark() -> void:
	assert_almost_eq(Daylight.sun_height(780, 360, 1200), 1.0, 0.001, "mezzogiorno solare")
	assert_lt(Daylight.sun_height(60, 360, 1200), -0.5)
	assert_almost_eq(Daylight.daylight_amount(Daylight.sun_height(780, 360, 1200)), 1.0)
	assert_almost_eq(Daylight.daylight_amount(Daylight.sun_height(0, 360, 1200)), 0.0)


func test_horizon_at_sunrise_and_sunset() -> void:
	assert_almost_eq(Daylight.sun_height(360, 360, 1200), 0.0)
	assert_almost_eq(Daylight.sun_height(1200, 360, 1200), 0.0)


func test_continuous_over_the_day() -> void:
	var prev: float = Daylight.sun_height(0, 450, 1020)
	for m: int in range(1, 1441):
		var v: float = Daylight.sun_height(m, 450, 1020)
		assert_lt(absf(v - prev), 0.02, "salto al minuto %d" % m)
		prev = v


func test_summer_days_are_longer_than_winter() -> void:
	var cal: CalendarConfig = load("res://data/config/calendar.tres") as CalendarConfig
	var lit: Array[int] = []
	for s: int in 4:
		var n: int = 0
		for m: int in 1440:
			if Daylight.sun_height(m, cal.sunrise_by_season[s], cal.sunset_by_season[s]) > 0.0:
				n += 1
		lit.append(n)
	assert_gt(lit[SimClock.Season.SUMMER], lit[SimClock.Season.SPRING])
	assert_gt(lit[SimClock.Season.SPRING], lit[SimClock.Season.WINTER])
