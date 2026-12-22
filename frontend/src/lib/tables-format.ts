import type { BillPolicy, GroupTableListItem } from "@/lib/api/types";
import {
  formatBillPolicy,
  formatDiscoverDistance,
} from "@/lib/discover-format";

export const TABLE_MEET_TIMES = ["19:00", "20:00", "20:30", "21:00", "22:00"] as const;
export const BILL_POLICY_CYCLE: BillPolicy[] = [
  "campuchia",
  "host_round_1",
  "looking_for_treat",
];

export function formatTableMeetTime(meetAt?: string | null) {
  if (!meetAt) return "19:00";
  const date = new Date(meetAt);
  if (Number.isNaN(date.getTime())) return "19:00";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function meetAtIsoFromHHmm(hhmm: string) {
  const [hours, minutes] = hhmm.split(":").map(Number);
  const date = new Date();
  date.setHours(hours || 19, minutes || 0, 0, 0);
  if (date.getTime() < Date.now()) {
    date.setDate(date.getDate() + 1);
  }
  return date.toISOString();
}

export function nextBillPolicy(current: BillPolicy): BillPolicy {
  const index = BILL_POLICY_CYCLE.indexOf(current);
  return BILL_POLICY_CYCLE[(index + 1) % BILL_POLICY_CYCLE.length];
}

export function occupiedCount(table: Pick<GroupTableListItem, "currentMembers" | "filledSlots">) {
  return table.currentMembers + table.filledSlots;
}

export function isTableFull(table: GroupTableListItem) {
  return (
    table.remainingSlots <= 0 ||
    table.status === "closed" ||
    table.status === "full"
  );
}

export function tableDistanceLabel(table: GroupTableListItem) {
  return formatDiscoverDistance(table.distanceMeters);
}

export function tableBillLabel(table: Pick<GroupTableListItem, "billPolicy">) {
  return formatBillPolicy(table.billPolicy);
}

export function guestSlotsFromMax(maxSlots: number, currentMembers = 1) {
  return Math.max(1, Math.min(5, maxSlots - currentMembers));
}

export function maxSlotsFromGuestSeats(guestSeats: number) {
  return Math.min(6, 1 + guestSeats);
}
