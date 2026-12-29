import { useSyncExternalStore } from "react";
import { onPhotoShapes, photoShape } from "@/lib/photoShape";

/** The shape of the photo `src`, drawn anew once it is known. */
export const usePhotoShape = (src: string | undefined) => useSyncExternalStore(onPhotoShapes, () => photoShape(src), () => undefined);
