class_name DeterministicRng
extends RefCounted
## Generatore casuale deterministico e salvabile.
##
## Stessa partita + stesso seme = stessi risultati: indispensabile per test,
## benchmark ripetibili e debug. `fork(nome)` crea un flusso indipendente e
## deterministico (es. uno per NPC o per sistema), così aggiungere estrazioni in
## un sistema non cambia i risultati degli altri.

var _rng: RandomNumberGenerator = RandomNumberGenerator.new()
var _seed: int = 0


func _init(seed_value: int = 0) -> void:
	_seed = seed_value
	_rng.seed = seed_value


func get_seed() -> int:
	return _seed


## Nuovo generatore indipendente derivato dal seme e dal nome del flusso.
func fork(stream_name: String) -> DeterministicRng:
	return DeterministicRng.new(hash([_seed, stream_name]))


## Intero in [from, to] (estremi inclusi).
func randi_range(from: int, to: int) -> int:
	return _rng.randi_range(from, to)


## Reale in [0, 1).
func randf() -> float:
	return _rng.randf()


func randf_range(from: float, to: float) -> float:
	return _rng.randf_range(from, to)


## Gaussiana con media e deviazione standard date.
func randfn(mean: float = 0.0, deviation: float = 1.0) -> float:
	return _rng.randfn(mean, deviation)


## true con probabilità `p`.
func chance(p: float) -> bool:
	return _rng.randf() < p


## Indice casuale pesato; -1 se tutti i pesi sono nulli.
func weighted_index(weights: PackedFloat32Array) -> int:
	var total: float = 0.0
	for w: float in weights:
		total += maxf(w, 0.0)
	if total <= 0.0:
		return -1
	var roll: float = _rng.randf() * total
	for i: int in weights.size():
		roll -= maxf(weights[i], 0.0)
		if roll < 0.0:
			return i
	return weights.size() - 1


func to_dict() -> Dictionary:
	# Lo stato è un intero a 64 bit: lo salviamo come stringa per non perdere
	# precisione nel JSON (che usa numeri a virgola mobile).
	return {"seed": str(_seed), "state": str(_rng.state)}


static func from_dict(data: Dictionary) -> DeterministicRng:
	var r: DeterministicRng = DeterministicRng.new(str(data.get("seed", "0")).to_int())
	r._rng.state = str(data.get("state", "0")).to_int()
	return r
