extends TestCase


func test_summarize_statistics() -> void:
	var samples: PackedFloat64Array = PackedFloat64Array()
	for i: int in 100:
		samples.append(float(i + 1))
	var r: Dictionary = BenchmarkRunner.summarize("x", 10, samples)
	assert_almost_eq(float(r["mean_ms"]), 50.5)
	assert_almost_eq(float(r["p95_ms"]), 95.0)
	assert_almost_eq(float(r["max_ms"]), 100.0)
	assert_eq(int(r["steps"]), 100)


func test_scenarios_are_found() -> void:
	var scenarios: Array[BenchmarkScenario] = BenchmarkRunner.load_scenarios()
	assert_true(scenarios.size() >= 2, "almeno gli scenari di calibrazione")
	var ids: Dictionary = {}
	for s: BenchmarkScenario in scenarios:
		assert_false(ids.has(s.get_id()), "ID scenario duplicato " + s.get_id())
		ids[s.get_id()] = true


func test_runner_produces_report_for_every_size() -> void:
	var runner: BenchmarkRunner = BenchmarkRunner.new()
	runner.sizes = PackedInt32Array([10, 50])
	runner.warmup_steps = 1
	runner.measured_steps = 5
	var scenarios: Array[BenchmarkScenario] = BenchmarkRunner.load_scenarios()
	var results: Array[Dictionary] = []
	for s: BenchmarkScenario in scenarios:
		results.append_array(runner.run_scenario(s))
	assert_eq(results.size(), scenarios.size() * 2)
	var md: String = BenchmarkRunner.to_markdown(scenarios, results, BenchmarkRunner.machine_info())
	assert_true(md.contains("| 50 |"), "riga per 50 abitanti")
	assert_true(md.contains("calibrazione"), "gli scenari di calibrazione sono dichiarati come tali")
