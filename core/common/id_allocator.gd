class_name IdAllocator
extends RefCounted
## Genera ID stringa stabili e **mai riutilizzati** (es. `npc_000123`).
##
## Gli ID finiscono nei salvataggi: il contatore viene salvato con la partita e,
## al caricamento, `register_existing()` garantisce che un ID già presente non
## venga mai riassegnato, anche se il contatore salvato fosse vecchio.

const DIGITS: int = 6

var prefix: String
var _next: int = 1


func _init(id_prefix: String) -> void:
	assert(id_prefix != "" and not id_prefix.contains("_"), "prefisso ID non valido")
	prefix = id_prefix


## Restituisce un nuovo ID, mai restituito prima da questo allocatore.
func allocate() -> String:
	var id: String = format_id(_next)
	_next += 1
	return id


func format_id(number: int) -> String:
	return "%s_%0*d" % [prefix, DIGITS, number]


## Numero progressivo di un ID di questo allocatore, oppure -1 se non è suo.
func parse_number(id: String) -> int:
	var head: String = prefix + "_"
	if not id.begins_with(head):
		return -1
	var digits: String = id.substr(head.length())
	if digits.is_empty() or not digits.is_valid_int():
		return -1
	return digits.to_int()


## Segnala un ID esistente (es. letto da un salvataggio): il contatore avanza oltre.
func register_existing(id: String) -> void:
	var number: int = parse_number(id)
	if number >= _next:
		_next = number + 1


func peek_next_number() -> int:
	return _next


func to_dict() -> Dictionary:
	return {"prefix": prefix, "next": _next}


static func from_dict(data: Dictionary) -> IdAllocator:
	var allocator: IdAllocator = IdAllocator.new(str(data.get("prefix", "")))
	allocator._next = maxi(1, int(data.get("next", 1)))
	return allocator
