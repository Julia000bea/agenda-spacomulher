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
};
export type State = {
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
  template: string;
  theme: "light" | "dark";
  loaded: boolean;
};
