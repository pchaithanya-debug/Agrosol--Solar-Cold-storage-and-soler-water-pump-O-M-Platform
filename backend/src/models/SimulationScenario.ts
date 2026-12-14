import { Schema, model, type InferSchemaType } from 'mongoose';
import { SIMULATION_SCENARIOS, type SimulationScenario as ScenarioKey } from '../constants';
import { applyJsonTransform } from './plugins';

const simulationScenarioSchema = new Schema(
  {
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true, index: true },
    scenario: { type: String, enum: [...SIMULATION_SCENARIOS], required: true },
    active: { type: Boolean, default: true },
    params: { type: Schema.Types.Mixed },
    startedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
    note: { type: String },
  },
  { timestamps: true },
);

simulationScenarioSchema.index({ installation: 1, startedAt: -1 });

applyJsonTransform(simulationScenarioSchema);

export type SimulationScenario = InferSchemaType<typeof simulationScenarioSchema> & { scenario: ScenarioKey };
export const SimulationScenarioModel = model<SimulationScenario>('SimulationScenario', simulationScenarioSchema);
