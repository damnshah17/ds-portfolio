import { Vector3 } from "three"

/**
 * The sea of clouds far below the islands. Its tops sit at CLOUD_SEA_Y; dive in and
 * it whites out, then an updraft lifts you gently back above it.
 */
export const CLOUD_SEA_Y = -45
/** How deep the white-out gets before the updraft wins (the old invisible floor). */
export const CLOUD_SEA_FLOOR = -56
/** A little wreck half-buried in the clouds: an old wooden glider, the secret down here. */
export const WRECK_POSITION = new Vector3(18, -47.5, 34)
export const WRECK_HEADING = 0.7
