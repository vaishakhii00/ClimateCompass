/**
 * web/src/lib/glossary.ts
 *
 * Plain-language definitions for scientific and engineering concepts.
 * Max 2 sentences per definition for easy reading.
 */

import projectMeta from "@/data/project_meta.json";

export interface GlossaryEntry {
  term: string;          // Plain-language user-facing term
  technicalName: string; // Engineering / scientific term
  definition: string;    // Max 2 sentences in easy language
}

const TOTAL_SIMULATIONS = projectMeta.kpis.total_simulations.toLocaleString("en-US");

export const GLOSSARY: Record<string, GlossaryEntry> = {
  thermalComfort: {
    term: "thermal comfort",
    technicalName: "Indoor thermal comfort",
    definition:
      "How pleasant indoor room temperatures feel without running air conditioning or heaters. A comfortable home stays close to temperatures people naturally find comfortable.",
  },
  discomfortHours: {
    term: "discomfort hours",
    technicalName: "Objective 1 (O1 discomfort)",
    definition:
      "Hours in a typical year when rooms inside become too hot or too cold. Fewer discomfort hours mean better comfort all year.",
  },
  humidity: {
    term: "humidity",
    technicalName: "Relative humidity (%)",
    definition:
      "The amount of water vapour in the air. High humidity slows sweat cooling, so rooms feel warmer and need steady airflow.",
  },
  insulation: {
    term: "insulation",
    technicalName: "Thermal insulation thickness (mm)",
    definition:
      "Foam or mineral-wool boards added to roofs or walls to slow down heat flow. It blocks harsh sun heat in summer and holds warmth indoors in winter.",
  },
  adaptiveComfort: {
    term: "adaptive comfort",
    technicalName: "Adaptive 90% comfort (ASHRAE 55)",
    definition:
      "A comfort range based on how people adjust clothing and open windows as outdoor weather changes. It works best in naturally ventilated homes.",
  },
  confidence: {
    term: "confidence (Low/Medium)",
    technicalName: "Confidence tier (Decision D-017)",
    definition:
      "Shows how well local survey records agree with computer comfort models in a city. Medium means stronger agreement; Low means treat results as a rough planning guide.",
  },
  pareto: {
    term: "Pareto / trade-off",
    technicalName: "Pareto trade-off frontier",
    definition:
      "Best-balance designs where you cannot make rooms more comfortable without raising cooling energy, or vice versa. Every point on this curve beats a standard brick home.",
  },
  surrogate: {
    term: "fast estimator trained on simulations",
    technicalName: "XGBoost surrogate model",
    definition:
      `A fast computer model trained on ${TOTAL_SIMULATIONS} EnergyPlus runs to estimate comfort and energy in milliseconds. It mirrors full physics simulations across design settings.`,
  },
  o1: {
    term: "hours uncomfortable",
    technicalName: "Objective 1 (O1 discomfort)",
    definition:
      "The percentage of hours in a year when indoor rooms feel too warm or too cool. Lower values mean more comfortable days.",
  },
  o2: {
    term: "heating & cooling energy",
    technicalName: "Objective 2 (O2 energy)",
    definition:
      "Estimated yearly heating and cooling energy needed per square metre (kWh/m²/yr) if you run mechanical AC or heaters.",
  },
  dualJudge: {
    term: "do our two comfort checks agree?",
    technicalName: "Dual-judge agreement (Adaptive 90% vs ML Champion)",
    definition:
      "Compares whether the physical adaptive comfort rule and the trained machine-learning model agree on indoor comfort.",
  },
  lowConfidence: {
    term: "treat as a rough guide",
    technicalName: "Low confidence tier (Decision D-017)",
    definition:
      "Local field survey data is limited or outdoor extremes push beyond training records. Use numbers for rough comparison rather than exact promises.",
  },
  uValue: {
    term: "heat loss rate (U-value)",
    technicalName: "Thermal transmittance U-value (W/m²·K)",
    definition:
      "Measures how quickly heat passes through a roof, wall, or window assembly. Lower U-values mean better insulation and less unwanted heat gain or loss.",
  },
  shgc: {
    term: "solar heat through glass (SHGC)",
    technicalName: "Solar Heat Gain Coefficient (SHGC)",
    definition:
      "The fraction of solar radiation admitted through a window (0 to 1). Lower SHGC glass or external overhangs block harsh summer sun in warm Indian climates.",
  },
  thermalMass: {
    term: "heat storage capacity (thermal mass)",
    technicalName: "Envelope thermal mass (Light / Medium / Heavy)",
    definition:
      "The ability of brick or concrete walls to absorb heat during peak afternoon sun and release it slowly at night. High thermal mass helps hot-dry climates, while lightweight walls cool faster in humid zones.",
  },
  pmv: {
    term: "predicted indoor warmth (PMV)",
    technicalName: "Predicted Mean Vote (Fanger PMV, ISO 7730)",
    definition:
      "A 7-point physics scale from -3 (cold) to +3 (hot) originally built for air-conditioned spaces. In free-running Indian homes, adaptive comfort is often more realistic than PMV.",
  },
  coolingLoad: {
    term: "AC cooling demand (cooling load)",
    technicalName: "Annual HVAC cooling & heating load (kWh/m²/yr)",
    definition:
      "The amount of heat energy an air-conditioner or heater must remove or add each year to hold rooms between 20°C and 26°C. Passive shading, cool roofs, and insulation shrink this load.",
  },
  rValue: {
    term: "insulation strength (R-value)",
    technicalName: "Thermal resistance R-value (m²·K/W)",
    definition:
      "Measures how strongly an insulation layer resists heat flow. Higher R-values (thicker EPS or mineral wool) slow heat entry through sunlit roofs and walls.",
  },
  sri: {
    term: "sun-bouncing roof paint (SRI)",
    technicalName: "Solar Reflectance Index / Solar Absorptance",
    definition:
      "Reflective cool-roof coatings keep solar absorptance low (0.30–0.40) so sunlight bounces off instead of heating the concrete roof slab.",
  },
};
