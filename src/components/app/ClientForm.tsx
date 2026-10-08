import { useState } from "react";
import { toast } from "sonner";
import { setState, uid } from "@/lib/store";
import type { Client } from "@/lib/types";
import { Btn, ErrorMsg, Field } from "./ui";

export function ClientForm({ client, onDone }: { client?: Client; onDone: (id: string) => void }) {
  const [v, setV] = useState<Omit<Client, "id">>(
    client ?? { name: "", phone: "", birth: "", notes: "", consent: false, consentAt: "" },
  );
  const [error, setError] = useState("");
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setError("");
    setV({ ...v, [k]: e.target.value });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (v.name.trim().length < 2) return setError("Informe o nome da cliente.");
    const digits = v.phone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13) return setError("WhatsApp inválido. Use DDD + número, ex.: (51) 99999-8888.");
    if (!v.consent) return setError("Marque o consentimento da cliente para salvar a ficha.");
    const id = client?.id ?? uid();
    const data = { ...v, name: v.name.trim(), id };
    const saved = await setState((s) => ({
      ...s,
      clients: client ? s.clients.map((c) => (c.id === id ? data : c)) : [...s.clients, data],
    }));
    if (!saved) return;
    toast.success(client ? "Dados atualizados" : "Cliente cadastrada");
    onDone(id);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nome">
        <input className="field" value={v.name} onChange={set("name")} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="WhatsApp">
          <input className="field" inputMode="tel" placeholder="(51) 99999-8888" value={v.phone} onChange={set("phone")} />
        </Field>
        <Field label="Nascimento">
          <input type="date" className="field" value={v.birth} onChange={set("birth")} />
        </Field>
      </div>
      <Field label="Observações" hint="Alergias e contraindicações aparecem em destaque na agenda.">
        <textarea className="field min-h-20" value={v.notes} onChange={set("notes")} placeholder="Ex.: alergia a ácidos" />
      </Field>
      <label className="flex items-start gap-2.5 rounded-xl bg-muted p-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-primary"
          checked={v.consent}
          onChange={(e) => {
            setError("");
            setV({ ...v, consent: e.target.checked, consentAt: e.target.checked ? (v.consentAt || new Date().toISOString()) : "" });
          }}
        />
        <span>
          <span className="font-semibold">A cliente autorizou o armazenamento dos seus dados</span>
          {v.consent && v.consentAt && (
            <span className="block text-xs text-muted-foreground">
              Registrado em {new Date(v.consentAt).toLocaleDateString("pt-BR")}
            </span>
          )}
        </span>
      </label>
      <ErrorMsg>{error}</ErrorMsg>
      <Btn type="submit" className="w-full py-3">Salvar</Btn>
    </form>
  );
}
