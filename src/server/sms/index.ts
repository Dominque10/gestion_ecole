// Envoi de messages (SMS et WhatsApp) derrière une interface interne (décision D1) : faux prestataires
// de test pour l'instant ; les vrais (B5) seront branchés sans toucher au reste de l'application.
import { randomUUID } from "node:crypto";
import { appendFileSync } from "node:fs";

export type Channel = "sms" | "whatsapp";

export interface SmsProvider {
  readonly channel: Channel;
  /** Coût unitaire indicatif en FCFA (vérification du plafond avant l'envoi). */
  readonly unitCost: number;
  /** Aucun prestataire pour ce canal (« none ») : rien n'est envoyé. */
  readonly disabled?: boolean;
  /** Envoie un message ; lève une erreur si le prestataire refuse ou ne répond pas (nouvel essai). */
  send(to: string, body: string): Promise<{ ref: string; cost: number }>;
}

/**
 * Faux prestataire : n'envoie rien, garde les messages en mémoire et les écrit dans le journal (ou
 * dans le fichier `SMS_FAKE_OUTBOX`, lu par les tests de bout en bout). Coûts : hypothèse H120.
 */
export class FakeSmsProvider implements SmsProvider {
  readonly sent: { to: string; body: string; ref: string }[] = [];
  /** Pour les tests : le prochain envoi échoue. */
  failNext = false;

  constructor(
    readonly channel: Channel = "sms",
    readonly unitCost = channel === "sms" ? 25 : 15,
  ) {}

  async send(to: string, body: string): Promise<{ ref: string; cost: number }> {
    if (this.failNext) {
      this.failNext = false;
      throw new Error(`Prestataire ${this.channel.toUpperCase()} indisponible (simulation)`);
    }
    const ref = `fake-${randomUUID()}`;
    this.sent.push({ to, body, ref });
    const outbox = process.env.SMS_FAKE_OUTBOX;
    if (outbox) {
      appendFileSync(
        outbox,
        `${JSON.stringify({ to, body, channel: this.channel, at: new Date().toISOString() })}\n`,
      );
    } else {
      console.log(`[${this.channel} factice] → ${to} : ${body}`);
    }
    return { ref, cost: this.unitCost };
  }
}

/** Aucun prestataire (« none ») : l'école n'a pas encore de contrat ; aucun message ne part. */
export class DisabledMessageProvider implements SmsProvider {
  readonly unitCost = 0;
  readonly disabled = true;
  constructor(readonly channel: Channel) {}
  async send(): Promise<{ ref: string; cost: number }> {
    throw new Error(`Aucun prestataire ${this.channel.toUpperCase()} configuré`);
  }
}

const providers: Partial<Record<Channel, SmsProvider>> = {};

/** Prestataire d'un canal (SMS : codes de connexion et alertes ; WhatsApp : au choix de l'école). */
export function getMessageProvider(channel: Channel): SmsProvider {
  const existing = providers[channel];
  if (existing) return existing;
  const name =
    (channel === "sms" ? process.env.SMS_PROVIDER : process.env.WHATSAPP_PROVIDER) || "fake";
  if (name === "none") providers[channel] = new DisabledMessageProvider(channel);
  else if (name === "fake") providers[channel] = new FakeSmsProvider(channel);
  else throw new Error(`Prestataire ${channel} inconnu : ${name} (choix B5)`);
  return providers[channel];
}

export function getSmsProvider(): SmsProvider {
  return getMessageProvider("sms");
}

export function setSmsProviderForTests(
  value: SmsProvider | undefined,
  channel: Channel = "sms",
): void {
  if (value) providers[channel] = value;
  else delete providers[channel];
}
