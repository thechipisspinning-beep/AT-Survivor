extends BenchmarkScenario
## Calibrazione: aggiorna 9 bisogni per abitante in array compatti (layout "hot data"
## previsto da ARCHITETTURA §3). Misura il costo di base di GDScript, non il gioco.

const NEEDS: int = 9

var _values: PackedFloat32Array = PackedFloat32Array()
var _rates: PackedFloat32Array = PackedFloat32Array()


func get_id() -> String:
	return "calibrazione_bisogni_soa"


func get_description() -> String:
	return "Aggiornamento di %d bisogni per abitante in PackedFloat32Array (un passo = un tick)." % NEEDS


func is_calibration() -> bool:
	return true


func setup(population: int, rng: DeterministicRng) -> void:
	_values.resize(population * NEEDS)
	_rates.resize(population * NEEDS)
	for i: int in _values.size():
		_values[i] = rng.randf()
		_rates[i] = rng.randf_range(0.0001, 0.002)


func step() -> void:
	for i: int in _values.size():
		_values[i] = clampf(_values[i] + _rates[i], 0.0, 1.0)


func teardown() -> void:
	_values = PackedFloat32Array()
	_rates = PackedFloat32Array()
