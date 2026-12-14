import { Schema, model, Document } from 'mongoose';

export interface ICloneFact {
  question: string;
  answer: string;
  createdAt: Date;
}

export interface ICloneProfile extends Document {
  ownerId: string;
  enabled: boolean;
  styleSummary: string; // Style guide generated from the owner's message history
  samples: string[]; // Real messages written by the owner, used as few-shot examples
  facts: ICloneFact[]; // Interview answers and free notes (owner-only input)
  skippedQuestions: number[];
  updatedAt: Date;
}

const CloneProfileSchema = new Schema<ICloneProfile>({
  ownerId: { type: String, required: true, unique: true },
  enabled: { type: Boolean, default: true },
  styleSummary: { type: String, default: '' },
  samples: { type: [String], default: [] },
  facts: {
    type: [
      {
        question: { type: String, required: true },
        answer: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },
  skippedQuestions: { type: [Number], default: [] },
  updatedAt: { type: Date, default: Date.now },
});

export const CloneProfile = model<ICloneProfile>('CloneProfile', CloneProfileSchema);
