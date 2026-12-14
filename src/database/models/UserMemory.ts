import { Schema, model, Document } from 'mongoose';

export interface IMemoryExchange {
  text: string; // What the user said to Botty
  reply: string; // What Botty answered
  at: Date;
}

/** What Botty remembers about each member who tags him. Only created on interaction. */
export interface IUserMemory extends Document {
  guildId: string;
  userId: string;
  notes: string; // Short observations written by the LLM, never instructions
  recent: IMemoryExchange[]; // Last exchanges, used to avoid repeating the same jokes
  exchangeCount: number;
  updatedAt: Date;
}

const UserMemorySchema = new Schema<IUserMemory>({
  guildId: { type: String, required: true },
  userId: { type: String, required: true },
  notes: { type: String, default: '' },
  recent: {
    type: [
      {
        text: { type: String, required: true },
        reply: { type: String, required: true },
        at: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },
  exchangeCount: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now },
});

UserMemorySchema.index({ guildId: 1, userId: 1 }, { unique: true });

export const UserMemory = model<IUserMemory>('UserMemory', UserMemorySchema);
