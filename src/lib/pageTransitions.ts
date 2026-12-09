/**
 * View transition types for the home ⇄ templates hand-off (styled in globals.css).
 * Going to the templates, the cream paper slides up over the Monet photo and the
 * home cube flies into the Cube tile; going home, the paper slides back down.
 */
export const TO_TEMPLATES = "to-templates";
export const TO_HOME = "to-home";

/** Only these two navigations animate; everything else swaps instantly as before. */
export const onHandOff = <T extends string>(cls: T) => ({ [TO_TEMPLATES]: cls, [TO_HOME]: cls, default: "none" });
