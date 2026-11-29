// Code de connexion du parent affiché à l'écran (site de démonstration, décision D38).
import { requestParentCode, type CodeRequestResult } from "@/server/auth/parent";
import { normalizePhone } from "@/server/auth/phone";
import { isDemoSite } from "@/server/env";
import { FakeSmsProvider } from "@/server/sms";
import { DEMO_PARENT } from "./accounts";

/**
 * Demande un code. Il n'est rendu (pour affichage) que sur le site de démonstration ET pour le seul
 * numéro du parent de démonstration : sur le serveur d'une vraie école réglé par erreur en site de
 * démonstration, le code des autres parents ne s'affiche jamais. Ce numéro étant partagé par tous les
 * visiteurs, le délai d'une minute entre deux codes ne s'y applique pas.
 */
export async function requestCode(
  phone: string,
  env: Record<string, string | undefined> = process.env,
): Promise<{ result: CodeRequestResult; shownCode?: string; demo: boolean }> {
  const demo = isDemoSite(env);
  if (!demo || normalizePhone(phone) !== normalizePhone(DEMO_PARENT.phone)) {
    return { result: await requestParentCode(phone), demo };
  }
  const capture = new FakeSmsProvider();
  const result = await requestParentCode(phone, capture, new Date(), 0);
  return { result, shownCode: capture.sent[0]?.body.match(/\d{6}/)?.[0], demo };
}
