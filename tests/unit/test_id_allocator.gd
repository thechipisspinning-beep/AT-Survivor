extends TestCase


func test_ids_are_sequential_and_formatted() -> void:
	var a: IdAllocator = IdAllocator.new("npc")
	assert_eq(a.allocate(), "npc_000001")
	assert_eq(a.allocate(), "npc_000002")


func test_ids_are_never_reused_after_many_allocations() -> void:
	var a: IdAllocator = IdAllocator.new("npc")
	var seen: Dictionary = {}
	for i: int in 5000:
		var id: String = a.allocate()
		assert_false(seen.has(id), "ID duplicato " + id)
		seen[id] = true
	assert_eq(seen.size(), 5000)


func test_round_trip_keeps_counter() -> void:
	var a: IdAllocator = IdAllocator.new("fam")
	a.allocate()
	a.allocate()
	var b: IdAllocator = IdAllocator.from_dict(JSON.parse_string(JSON.stringify(a.to_dict())) as Dictionary)
	assert_eq(b.prefix, "fam")
	assert_eq(b.allocate(), "fam_000003")


func test_register_existing_prevents_reuse_with_stale_counter() -> void:
	# Un salvataggio con contatore vecchio non deve far riassegnare ID già usati.
	var a: IdAllocator = IdAllocator.from_dict({"prefix": "npc", "next": 2})
	a.register_existing("npc_000040")
	a.register_existing("npc_000007")
	a.register_existing("fam_000900")
	assert_eq(a.allocate(), "npc_000041")


func test_parse_number_rejects_foreign_ids() -> void:
	var a: IdAllocator = IdAllocator.new("npc")
	assert_eq(a.parse_number("npc_000123"), 123)
	assert_eq(a.parse_number("evt_000123"), -1)
	assert_eq(a.parse_number("npc_"), -1)
	assert_eq(a.parse_number("npc_12a"), -1)


func test_ids_beyond_six_digits_stay_unique() -> void:
	var a: IdAllocator = IdAllocator.from_dict({"prefix": "evt", "next": 999999})
	assert_eq(a.allocate(), "evt_999999")
	assert_eq(a.allocate(), "evt_1000000")
	assert_eq(a.parse_number("evt_1000000"), 1000000)
