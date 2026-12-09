/**
 * View transition types for the home ⇄ templates hand-off (styled in globals.css):
 * the cream page slides up over the photo, which shrinks into a rounded card.
 */
export const TO_TEMPLATES = "to-templates";
export const TO_HOME = "to-home";

/** Only these two navigations animate; everything else swaps instantly as before. */
export const onHandOff = <T extends string>(cls: T) => ({ [TO_TEMPLATES]: cls, [TO_HOME]: cls, default: "none" });
