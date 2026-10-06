import { useState } from "react";
import { toast } from "sonner";
import { setState, uid } from "@/lib/store";
import type { Client } from "@/lib/types";
import { Btn, ErrorMsg, Field } from "./ui";

export function ClientForm({ client, onDone }: { client?: Client; onDone: (id: string) => void }) {
  const [v, setV] = useState<Omit<Client, "id">>(
    client ?? { name: "", phone: "", birth: "", notes: "" },
  );
  const [error, setError] = useState("");
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setError("");
    setV({ ...v, [k]: e.target.value });
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (v.name.trim().length < 2) return setError("Informe o nome da cliente.");
    const digits = v.phone.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 13) return setError("WhatsApp inválido. Use DDD + número, ex.: (51) 99999-8888.");
    const id = client?.id ?? uid();
    const data = { ...v, name: v.name.trim(), id };
    setState((s) => ({
      ...s,
      clients: client ? s.clients.map((c) => (c.id === id ? data : c)) : [...s.clients, data],
    }));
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
      <ErrorMsg>{error}</ErrorMsg>
      <Btn type="submit" className="w-full py-3">Salvar</Btn>
    </form>
  );
}
