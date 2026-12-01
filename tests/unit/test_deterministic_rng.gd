extends TestCase


func _sequence(r: DeterministicRng, count: int) -> PackedFloat32Array:
	var out: PackedFloat32Array = PackedFloat32Array()
	for i: int in count:
		out.append(r.randf())
	return out


func test_same_seed_same_sequence() -> void:
	assert_eq(_sequence(DeterministicRng.new(42), 50), _sequence(DeterministicRng.new(42), 50))


func test_different_seeds_differ() -> void:
	assert_true(_sequence(DeterministicRng.new(1), 20) != _sequence(DeterministicRng.new(2), 20))


func test_save_and_restore_continues_identically() -> void:
	var a: DeterministicRng = DeterministicRng.new(987654321)
	_sequence(a, 17)
	var json: String = JSON.stringify(a.to_dict())
	var b: DeterministicRng = DeterministicRng.from_dict(JSON.parse_string(json) as Dictionary)
	assert_eq(_sequence(b, 30), _sequence(a, 30), "dopo il ripristino")
	assert_eq(b.get_seed(), 987654321)


func test_fork_is_deterministic_and_independent() -> void:
	var root_a: DeterministicRng = DeterministicRng.new(7)
	var root_b: DeterministicRng = DeterministicRng.new(7)
	# Estrazioni sul flusso principale non cambiano i flussi derivati.
	_sequence(root_b, 100)
	assert_eq(_sequence(root_a.fork("npc_000001"), 10), _sequence(root_b.fork("npc_000001"), 10))
	assert_true(_sequence(root_a.fork("npc_000001"), 10) != _sequence(root_a.fork("npc_000002"), 10))


func test_weighted_index_respects_weights() -> void:
	var r: DeterministicRng = DeterministicRng.new(3)
	var counts: PackedInt32Array = [0, 0, 0]
	for i: int in 30000:
		counts[r.weighted_index(PackedFloat32Array([1.0, 0.0, 3.0]))] += 1
	assert_eq(counts[1], 0, "peso nullo mai scelto")
	assert_almost_eq(counts[2] / 30000.0, 0.75, 0.02, "quota del peso 3")
	assert_eq(r.weighted_index(PackedFloat32Array([0.0, 0.0])), -1)


func test_randfn_statistics() -> void:
	var r: DeterministicRng = DeterministicRng.new(11)
	var total: float = 0.0
	var sq: float = 0.0
	var n: int = 20000
	for i: int in n:
		var v: float = r.randfn(5.0, 2.0)
		total += v
		sq += v * v
	var mean: float = total / n
	assert_almost_eq(mean, 5.0, 0.06, "media")
	assert_almost_eq(sqrt(sq / n - mean * mean), 2.0, 0.06, "deviazione")
