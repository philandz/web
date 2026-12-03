import type { PackId } from "./tokens";

/**
 * Illustration packs (ADR-0006), from `public/themes/<pack>/manifest.json`. Each scene
 * has a light and a dark WebP: `/themes/<pack>/<scene>-<light|dark>.webp`. Packs don't
 * all draw every scene: zen and tet skip the money scenes.
 */
export type ArtScene =
  | "welcome"
  | "empty-transactions"
  | "empty-tasks"
  | "empty-notes"
  | "empty-day"
  | "budget-on-track"
  | "budget-over"
  | "debt-paid"
  | "group-settled"
  | "focus-done"
  | "offline"
  | "lunar-day";

export interface ArtInfo {
  w: number;
  h: number;
  vi: string;
  en: string;
}

export const ART: Record<PackId, Partial<Record<ArtScene, ArtInfo>>> = {
  candy: {
    "welcome": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh cánh cửa mở, bên ngưỡng cửa có một nhành lá.", en: "Bông, a round rosy-cheeked gumdrop, sits beside an open doorway with a leafy sprig at the threshold." },
    "empty-transactions": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh chiếc ví mở để lộ ngăn trống.", en: "Bông, a round rosy-cheeked gumdrop, sits beside an open coin purse with an empty compartment." },
    "empty-tasks": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh tờ danh sách có dấu tích bên cạnh chiếc bút đã đặt xuống.", en: "Bông, a round rosy-cheeked gumdrop, sits beside a checklist with tick marks and a pencil laid beside it." },
    "empty-notes": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh cuốn sổ mở ra hai trang trắng bên cạnh cây bút.", en: "Bông, a round rosy-cheeked gumdrop, sits beside an open notebook with blank pages and a pencil." },
    "empty-day": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh tờ lịch để bàn lật mở một trang trống.", en: "Bông, a round rosy-cheeked gumdrop, sits beside a standing desk calendar displaying a blank page." },
    "budget-on-track": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh những chồng xu xếp ngay ngắn trên khay.", en: "Bông, a round rosy-cheeked gumdrop, sits beside neat stacks of plain coins on a level tray." },
    "budget-over": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh chiếc túi nghiêng nhẹ, mấy đồng xu nằm cạnh miệng túi.", en: "Bông, a round rosy-cheeked gumdrop, sits beside a tilted pouch with a few coins resting beside its opening." },
    "debt-paid": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh phong bì có dấu tích trên niêm phong và đồng xu bên cạnh.", en: "Bông, a round rosy-cheeked gumdrop, sits beside a sealed envelope with a tick on its seal and a coin beside it." },
    "group-settled": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh ba đĩa xu xếp quanh một chiếc khay chung.", en: "Bông, a round rosy-cheeked gumdrop, sits beside three small coin dishes arranged around a shared tray." },
    "focus-done": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh chiếc đồng hồ cát với cát đã lắng xuống bầu dưới.", en: "Bông, a round rosy-cheeked gumdrop, sits beside an hourglass with the sand gathered in its lower bulb." },
    "offline": { w: 960, h: 720, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh hai đầu dây rời nhau, giữa chúng có một chiếc lá.", en: "Bông, a round rosy-cheeked gumdrop, sits beside two unplugged cable ends with a leaf in the gap." },
    "lunar-day": { w: 320, h: 320, vi: "Bông, viên kẹo tròn má hồng, ngồi cạnh huy hiệu trăng tròn có một dải mây cong.", en: "Bông, a round rosy-cheeked gumdrop, sits beside a full-moon badge with a curved band of cloud." },
  },
  neon: {
    "welcome": { w: 960, h: 720, vi: "Nhà phố nhiều tầng có ban công và mái hiên ở góc vỉa hè.", en: "A tall townhouse with balconies and awnings on a corner lot." },
    "empty-transactions": { w: 960, h: 720, vi: "Chiếc ví mở để lộ ngăn trống.", en: "An open coin purse with an empty compartment." },
    "empty-tasks": { w: 960, h: 720, vi: "Tờ danh sách có dấu tích bên cạnh chiếc bút đã đặt xuống.", en: "A checklist with tick marks and a pencil laid beside it." },
    "empty-notes": { w: 960, h: 720, vi: "Cuốn sổ mở ra hai trang trắng bên cạnh cây bút.", en: "An open notebook with blank pages and a pencil." },
    "empty-day": { w: 960, h: 720, vi: "Tờ lịch để bàn lật mở một trang trống.", en: "A standing desk calendar displaying a blank page." },
    "budget-on-track": { w: 960, h: 720, vi: "Những chồng xu xếp ngay ngắn trên khay.", en: "Neat stacks of plain coins on a level tray." },
    "budget-over": { w: 960, h: 720, vi: "Chiếc túi nghiêng nhẹ, mấy đồng xu nằm cạnh miệng túi.", en: "A tilted pouch with a few coins resting beside its opening." },
    "debt-paid": { w: 960, h: 720, vi: "Phong bì có dấu tích trên niêm phong và đồng xu bên cạnh.", en: "A sealed envelope with a tick on its seal and a coin beside it." },
    "group-settled": { w: 960, h: 720, vi: "Ba đĩa xu xếp quanh một chiếc khay chung.", en: "Three small coin dishes arranged around a shared tray." },
    "focus-done": { w: 960, h: 720, vi: "Chiếc đồng hồ cát với cát đã lắng xuống bầu dưới.", en: "An hourglass with the sand gathered in its lower bulb." },
    "offline": { w: 960, h: 720, vi: "Hai đầu dây tách nhau trên vỉa hè, giữa hai đầu dây có một chiếc lá.", en: "Two unplugged cable ends face each other on the pavement, with a leaf between them." },
    "lunar-day": { w: 320, h: 320, vi: "Huy hiệu trăng tròn có một dải mây cong.", en: "A full-moon badge with a curved band of cloud." },
  },
  notebook: {
    "welcome": { w: 960, h: 720, vi: "Nắng rọi qua khung cửa mở, cạnh cửa có nhành lá.", en: "Sunlight falls through an open doorway beside a leafy sprig." },
    "empty-transactions": { w: 960, h: 720, vi: "Chiếc ví mở để lộ ngăn trống.", en: "An open coin purse with an empty compartment." },
    "empty-tasks": { w: 960, h: 720, vi: "Tờ danh sách có dấu tích bên cạnh chiếc bút đã đặt xuống.", en: "A checklist with tick marks and a pencil laid beside it." },
    "empty-notes": { w: 960, h: 720, vi: "Cuốn sổ mở ra hai trang trắng bên cạnh cây bút.", en: "An open notebook with blank pages and a pencil." },
    "empty-day": { w: 960, h: 720, vi: "Tờ lịch để bàn lật mở một trang trống.", en: "A standing desk calendar displaying a blank page." },
    "budget-on-track": { w: 960, h: 720, vi: "Những chồng xu xếp ngay ngắn trên khay.", en: "Neat stacks of plain coins on a level tray." },
    "budget-over": { w: 960, h: 720, vi: "Chiếc túi nghiêng nhẹ, mấy đồng xu nằm cạnh miệng túi.", en: "A tilted pouch with a few coins resting beside its opening." },
    "debt-paid": { w: 960, h: 720, vi: "Phong bì có dấu tích trên niêm phong và đồng xu bên cạnh.", en: "A sealed envelope with a tick on its seal and a coin beside it." },
    "group-settled": { w: 960, h: 720, vi: "Ba đĩa xu xếp quanh một chiếc khay chung.", en: "Three small coin dishes arranged around a shared tray." },
    "focus-done": { w: 960, h: 720, vi: "Chiếc đồng hồ cát với cát đã lắng xuống bầu dưới.", en: "An hourglass with the sand gathered in its lower bulb." },
    "offline": { w: 960, h: 720, vi: "Hai đầu dây rời nhau, giữa chúng có một chiếc lá.", en: "Two unplugged cable ends with a leaf in the gap." },
    "lunar-day": { w: 320, h: 320, vi: "Huy hiệu trăng tròn có một dải mây cong.", en: "A full-moon badge with a curved band of cloud." },
  },
  tropical: {
    "welcome": { w: 960, h: 720, vi: "Cánh cửa mở, bên ngưỡng cửa có một nhành lá.", en: "An open doorway with a leafy sprig at the threshold." },
    "empty-transactions": { w: 960, h: 720, vi: "Chiếc ví mở để lộ ngăn trống.", en: "An open coin purse with an empty compartment." },
    "empty-tasks": { w: 960, h: 720, vi: "Tờ danh sách có dấu tích bên cạnh chiếc bút đã đặt xuống.", en: "A checklist with tick marks and a pencil laid beside it." },
    "empty-notes": { w: 960, h: 720, vi: "Cuốn sổ mở ra hai trang trắng bên cạnh cây bút.", en: "An open notebook with blank pages and a pencil." },
    "empty-day": { w: 960, h: 720, vi: "Tờ lịch để bàn lật mở một trang trống.", en: "A standing desk calendar displaying a blank page." },
    "budget-on-track": { w: 960, h: 720, vi: "Những chồng xu xếp ngay ngắn trên khay.", en: "Neat stacks of plain coins on a level tray." },
    "budget-over": { w: 960, h: 720, vi: "Chiếc túi nghiêng nhẹ, mấy đồng xu nằm cạnh miệng túi.", en: "A tilted pouch with a few coins resting beside its opening." },
    "debt-paid": { w: 960, h: 720, vi: "Phong bì có dấu tích trên niêm phong và đồng xu bên cạnh.", en: "A sealed envelope with a tick on its seal and a coin beside it." },
    "group-settled": { w: 960, h: 720, vi: "Ba đĩa xu xếp quanh một chiếc khay chung.", en: "Three small coin dishes arranged around a shared tray." },
    "focus-done": { w: 960, h: 720, vi: "Chiếc đồng hồ cát với cát đã lắng xuống bầu dưới.", en: "An hourglass with the sand gathered in its lower bulb." },
    "offline": { w: 960, h: 720, vi: "Hai đầu phích cắm rời nhau, dây uốn quanh chiếc lá chuối.", en: "Two loose plug ends with a cable curled around a banana leaf." },
    "lunar-day": { w: 320, h: 320, vi: "Huy hiệu trăng tròn có một dải mây cong.", en: "A full-moon badge with a curved band of cloud." },
  },
  zen: {
    "welcome": { w: 960, h: 720, vi: "Cánh cửa mở, bên ngưỡng cửa có một nhành lá.", en: "An open doorway with a leafy sprig at the threshold." },
    "empty-tasks": { w: 960, h: 720, vi: "Tờ danh sách có dấu tích bên cạnh chiếc bút đã đặt xuống.", en: "A checklist with tick marks and a pencil laid beside it." },
    "empty-notes": { w: 960, h: 720, vi: "Cuốn sổ mở ra hai trang trắng bên cạnh cây bút.", en: "An open notebook with blank pages and a pencil." },
    "empty-day": { w: 960, h: 720, vi: "Tờ lịch để bàn lật mở một trang trống.", en: "A standing desk calendar displaying a blank page." },
    "focus-done": { w: 960, h: 720, vi: "Chiếc đồng hồ cát với cát đã lắng xuống bầu dưới.", en: "An hourglass with the sand gathered in its lower bulb." },
    "offline": { w: 960, h: 720, vi: "Hai đầu dây rời nhau, giữa chúng có một chiếc lá.", en: "Two unplugged cable ends with a leaf in the gap." },
  },
  tet: {
    "welcome": { w: 960, h: 720, vi: "Cánh cửa mở, bên ngưỡng cửa có một nhành lá.", en: "An open doorway with a leafy sprig at the threshold." },
    "empty-transactions": { w: 960, h: 720, vi: "Chiếc ví mở để lộ ngăn trống.", en: "An open coin purse with an empty compartment." },
    "empty-tasks": { w: 960, h: 720, vi: "Tờ danh sách có dấu tích bên cạnh chiếc bút đã đặt xuống.", en: "A checklist with tick marks and a pencil laid beside it." },
    "empty-notes": { w: 960, h: 720, vi: "Cuốn sổ mở ra hai trang trắng bên cạnh cây bút.", en: "An open notebook with blank pages and a pencil." },
    "empty-day": { w: 960, h: 720, vi: "Tờ lịch để bàn lật mở một trang trống.", en: "A standing desk calendar displaying a blank page." },
    "budget-on-track": { w: 960, h: 720, vi: "Những chồng xu xếp ngay ngắn trên khay.", en: "Neat stacks of plain coins on a level tray." },
    "budget-over": { w: 960, h: 720, vi: "Chiếc túi nghiêng nhẹ, mấy đồng xu nằm cạnh miệng túi.", en: "A tilted pouch with a few coins resting beside its opening." },
    "debt-paid": { w: 960, h: 720, vi: "Phong bì có dấu tích trên niêm phong và đồng xu bên cạnh.", en: "A sealed envelope with a tick on its seal and a coin beside it." },
    "group-settled": { w: 960, h: 720, vi: "Ba đĩa xu xếp quanh một chiếc khay chung.", en: "Three small coin dishes arranged around a shared tray." },
    "focus-done": { w: 960, h: 720, vi: "Chiếc đồng hồ cát với cát đã lắng xuống bầu dưới.", en: "An hourglass with the sand gathered in its lower bulb." },
    "offline": { w: 960, h: 720, vi: "Hai đầu dây rời nhau, giữa chúng có một chiếc lá.", en: "Two unplugged cable ends with a leaf in the gap." },
    "lunar-day": { w: 320, h: 320, vi: "Huy hiệu trăng tròn có một dải mây cong.", en: "A full-moon badge with a curved band of cloud." },
  },
};

export function artSrc(pack: PackId, scene: ArtScene | "pattern", dark: boolean): string {
  return `/themes/${pack}/${scene}-${dark ? "dark" : "light"}.webp`;
}
