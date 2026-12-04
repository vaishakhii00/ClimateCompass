import { DesignVariables } from "@/types";
import { clampDesignVariables } from "./design_params";

export interface SampleDesignPreset {
  id: string;
  name: string;
  description: string;
  variables: DesignVariables;
}

export const SAMPLE_DESIGNS: SampleDesignPreset[] = [
  {
    id: "standard_home",
    name: "Standard home",
    description: "Uninsulated brick walls and plain roof finish matching our standard baseline.",
    variables: clampDesignVariables({
      roof_insulation_thickness: 0,
      wall_insulation_thickness: 0,
      wall_mass_class: "medium",
      roof_solar_absorptance: 0.60,
      wwr: 15,
      orientation: 0,
      shading_depth: 0.30,
      ventilation_ach: 5.0,
    }),
  },
  {
    id: "cool_roof_home",
    name: "Cool-roof home",
    description: "Reflective cool roof coating, wider window overhang shades, and higher natural airflow.",
    variables: clampDesignVariables({
      roof_insulation_thickness: 50,
      wall_insulation_thickness: 25,
      wall_mass_class: "medium",
      roof_solar_absorptance: 0.30,
      wwr: 15,
      orientation: 0,
      shading_depth: 0.75,
      ventilation_ach: 10.0,
    }),
  },
  {
    id: "well_insulated_home",
    name: "Well-insulated home",
    description: "Heavy concrete walls with thick roof and wall insulation to stabilize indoor heat.",
    variables: clampDesignVariables({
      roof_insulation_thickness: 150,
      wall_insulation_thickness: 125,
      wall_mass_class: "heavy",
      roof_solar_absorptance: 0.35,
      wwr: 12,
      orientation: 180,
      shading_depth: 0.85,
      ventilation_ach: 8.0,
    }),
  },
];
