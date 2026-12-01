extends TestCase


func test_four_orientations_at_ninety_degrees() -> void:
	assert_almost_eq(IsoCameraMath.yaw_for_index(0), deg_to_rad(45.0))
	assert_almost_eq(IsoCameraMath.yaw_for_index(1) - IsoCameraMath.yaw_for_index(0), PI / 2.0)
	assert_almost_eq(IsoCameraMath.yaw_for_index(4), IsoCameraMath.yaw_for_index(0))
	assert_almost_eq(IsoCameraMath.yaw_for_index(-1), IsoCameraMath.yaw_for_index(3))


func test_ground_axes_are_flat_and_perpendicular() -> void:
	for i: int in 4:
		var axes: Array[Vector3] = IsoCameraMath.ground_axes(IsoCameraMath.yaw_for_index(i))
		assert_almost_eq(axes[0].y, 0.0)
		assert_almost_eq(axes[1].y, 0.0)
		assert_almost_eq(axes[0].dot(axes[1]), 0.0)
		assert_almost_eq(axes[0].length(), 1.0)


func test_pan_follows_screen_directions_after_rotation() -> void:
	# Con la camera ruotata di 90°, "su" sullo schermo diventa la vecchia "destra".
	var yaw0: float = IsoCameraMath.yaw_for_index(0)
	var yaw1: float = IsoCameraMath.yaw_for_index(1)
	var up_after: Vector3 = IsoCameraMath.pan_offset(Vector2(0, 1), yaw1, 1.0)
	var right_before: Vector3 = IsoCameraMath.pan_offset(Vector2(1, 0), yaw0, 1.0)
	assert_almost_eq(up_after.dot(right_before), -1.0, 0.001)


func test_drag_moves_world_with_the_pointer() -> void:
	var yaw: float = IsoCameraMath.yaw_for_index(0)
	var axes: Array[Vector3] = IsoCameraMath.ground_axes(yaw)
	var off: Vector3 = IsoCameraMath.drag_offset(Vector2(100, 0), yaw, 40.0, 800.0)
	# 100 px su 800 px che mostrano 40 m = 5 m, nella direzione opposta al trascinamento.
	assert_almost_eq(off.length(), 5.0, 0.001)
	assert_almost_eq(off.normalized().dot(axes[0]), -1.0, 0.001)


func test_zoom_and_target_are_clamped() -> void:
	assert_eq(IsoCameraMath.clamp_zoom(1.0), IsoCameraMath.ZOOM_MIN)
	assert_eq(IsoCameraMath.clamp_zoom(1e6), IsoCameraMath.ZOOM_MAX)
	var t: Vector3 = IsoCameraMath.clamp_target(Vector3(-50, 3, 500), Vector2(192, 192))
	assert_eq(t, Vector3(0, 3, 192))
