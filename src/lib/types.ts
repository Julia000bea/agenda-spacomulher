export type Service = { id: string; name: string; duration: number; price: number };
export type Client = {
  id: string;
  name: string;
  phone: string;
  birth: string;
  notes: string;
  consent: boolean;
  consentAt: string;
};
export type Status = "agendado" | "concluido" | "cancelado";
export type Appointment = {
  id: string;
  clientId: string;
  serviceId: string;
  date: string;
  time: string;
  status: Status;
  lembrete_enviado_em?: string | null;
  /** Como o lembrete foi enviado (preenchido pelo app ou pelo envio automático). */
  lembrete_via?: "manual" | "automatico" | null;
  /** Último erro do envio automático (só leitura no app). */
  lembrete_erro?: string | null;
};
export type State = {
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  template: string;
  theme: "light" | "dark";
  /** Envio automático de lembretes pelo WhatsApp (YCloud). */
  lembreteAuto: boolean;
  /** Hora (Brasília) em que o envio automático começa, para os atendimentos do dia seguinte. */
  lembreteHora: number;
  loaded: boolean;
};
