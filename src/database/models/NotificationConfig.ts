import { Schema, model, Document } from 'mongoose';

export interface INotificationConfig extends Document {
  guildId: string;
  enabled: boolean;
  channelId?: string; // Salon des annonces
  lastArticleAnnouncedAt?: Date; // Curseur : announcedAt du dernier article notifié
  lastKeepioIosVersion?: string; // Dernière version iOS notifiée
  lastKeepioAndroidVersion?: string; // Dernier versionCode Android notifié ('none' tant que rien n'est en production)
}

const NotificationConfigSchema = new Schema<INotificationConfig>({
  guildId: { type: String, required: true, unique: true },
  enabled: { type: Boolean, default: true },
  channelId: { type: String, required: false },
  lastArticleAnnouncedAt: { type: Date, required: false },
  lastKeepioIosVersion: { type: String, required: false },
  lastKeepioAndroidVersion: { type: String, required: false },
});

export const NotificationConfig = model<INotificationConfig>('NotificationConfig', NotificationConfigSchema);
