"use client";

import { useSyncExternalStore } from "react";
import { Vibrate } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  TAP_VIBRATION_EVENT,
  TAP_VIBRATION_KEY,
  TAP_VIBRATION_MS,
  canVibrate,
  setTapVibration,
  tapVibrationEnabled,
} from "@/lib/tap-feedback";

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === TAP_VIBRATION_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(TAP_VIBRATION_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(TAP_VIBRATION_EVENT, onChange);
  };
}

// "Vibrar ao tocar" (Configurações > Permissões): liga e desliga a vibração curta dos botões neste
// aparelho. A escolha fica só no aparelho (localStorage). Veja docs/dev/retorno-de-toque.md.
export function TapFeedbackCard() {
  const supported = useSyncExternalStore(subscribe, () => canVibrate(navigator), () => true);
  const enabled = useSyncExternalStore(subscribe, () => tapVibrationEnabled(window.localStorage), () => true);

  function toggle() {
    const next = !enabled;
    setTapVibration(window.localStorage, next);
    window.dispatchEvent(new Event(TAP_VIBRATION_EVENT));
    if (next && canVibrate(navigator)) navigator.vibrate(TAP_VIBRATION_MS * 3);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Vibrar ao tocar</CardTitle>
        <CardDescription>
          Uma vibração curta confirma que o toque num botão foi registrado. Vale só para este aparelho.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {supported ? (
          <>
            <p className="text-sm text-muted-foreground">
              {enabled ? "A vibração está ligada neste aparelho." : "A vibração está desligada neste aparelho."}
            </p>
            <Button variant="outline" className="self-start" onClick={toggle}>
              <Vibrate />
              {enabled ? "Desligar vibração" : "Ligar vibração"}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Este navegador não permite vibração (no iPhone, o Safari não oferece). Os botões continuam
            mostrando o efeito visual ao serem tocados.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
