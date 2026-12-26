// Licensed photographs from Wikimedia Commons, cropped and toned, chosen by industry. They illustrate the trade, never the company.
// To use your own or a generated picture, put a .webp and a half-size -s.webp in img/ and change the entry.
const pic = (name, w, h, alt, pos, credit) => ({ src: `img/${name}.webp`, small: `img/${name}-s.webp`, w, h, alt, pos, credit });
const SCENES = {
  packaging: {
    hero: pic('packaging-hero', 1500, 1392, 'Tall warehouse racks stacked with cartons', '62% 50%', {"by":"Shixart1985","url":"https://commons.wikimedia.org/wiki/File:Warehouse_filled_with_stacked_pallets_showcasing_efficient_space_usage_during_daytime_operations.jpg","lic":"CC BY 2.0","licUrl":"https://creativecommons.org/licenses/by/2.0"}),
    band: pic('packaging-band', 1800, 1020, 'A paper machine winding a wide white roll', '50% 45%', {"by":"Work With Sounds","url":"https://commons.wikimedia.org/wiki/File:PM-52_Dryer_section.JPG","lic":"CC BY-SA 4.0","licUrl":"https://creativecommons.org/licenses/by-sa/4.0"}),
    detail: pic('packaging-detail', 1000, 937, 'The torn edge of corrugated board', '50% 50%', {"by":"Richard Wheeler (Zephyris)","url":"https://commons.wikimedia.org/wiki/File:Corrugated_Cardboard.JPG","lic":"CC BY-SA 3.0","licUrl":"https://creativecommons.org/licenses/by-sa/3.0/"}),
    close: pic('packaging-close', 1000, 1111, 'Cartons on a warehouse shelf', '50% 50%', {"by":"Shixart1985","url":"https://commons.wikimedia.org/wiki/File:Warehouse_filled_with_stacked_pallets_showcasing_efficient_space_usage_during_daytime_operations.jpg","lic":"CC BY 2.0","licUrl":"https://creativecommons.org/licenses/by/2.0"}),
  },
  logistics: {
    hero: pic('logistics-hero', 1500, 1247, 'A row of container cranes against a clear sky', '60% 60%', {"by":"H. Zell","url":"https://commons.wikimedia.org/wiki/File:Container-Terminal_Bremerhaven_02.jpg","lic":"CC BY-SA 3.0","licUrl":"https://creativecommons.org/licenses/by-sa/3.0"}),
    band: pic('logistics-band', 1612, 691, 'A wall of stacked shipping containers', '50% 70%', {"by":"AgainErick","url":"https://commons.wikimedia.org/wiki/File:Shipping_container_stacks_-_Port_of_Rotterdam_-_2014_-_5.jpg","lic":"CC BY-SA 4.0","licUrl":"https://creativecommons.org/licenses/by-sa/4.0"}),
    detail: pic('logistics-detail', 1000, 923, 'A container port lit up at night', '50% 50%', {"by":"Huhu Uet","url":"https://commons.wikimedia.org/wiki/File:Container_Terminal_Tollerort_02.jpg","lic":"CC BY-SA 4.0","licUrl":"https://creativecommons.org/licenses/by-sa/4.0"}),
    close: pic('logistics-close', 614, 612, 'Shipping containers, seen close', '50% 50%', {"by":"AgainErick","url":"https://commons.wikimedia.org/wiki/File:Shipping_container_stacks_-_Port_of_Rotterdam_-_2014_-_5.jpg","lic":"CC BY-SA 4.0","licUrl":"https://creativecommons.org/licenses/by-sa/4.0"}),
  },
  technology: { hero: pic('technology-hero', 1600, 933, 'An aisle of server racks', '50% 50%', {"by":"The National Archives (UK)","url":"https://commons.wikimedia.org/wiki/File:A_view_of_the_server_room_at_The_National_Archives.jpg","lic":"CC BY 3.0","licUrl":"https://creativecommons.org/licenses/by/3.0"}) },
  general: { hero: pic('general-hero', 1600, 1066, 'A glass office building at dusk', '45% 50%', {"by":"Dietmar Rabich","url":"https://commons.wikimedia.org/wiki/File:M%C3%BCnster,_LVM,_B%C3%BCrogeb%C3%A4ude_--_2013_--_5149-51.jpg","lic":"CC BY-SA 4.0","licUrl":"https://creativecommons.org/licenses/by-sa/4.0"}) },
};
SCENES.manufacturing = { hero: SCENES.packaging.band };
const WORDS = [['packaging', /packag|carton|\bbox|corrugat|paper/i], ['logistics', /logistic|freight|transport|shipping|cargo|warehous/i], ['technology', /software|technolog|\bdata\b|digital|infotech|cloud|\bIT\b/], ['manufacturing', /manufactur|industr|engineer|textile|\bmill|machin|steel/i]];
export function sceneFor({ industry, company }) {
  const kind = WORDS.find(([, r]) => r.test(industry ?? '')) ?? WORDS.find(([, r]) => r.test(company));
  return SCENES[kind?.[0]] ?? SCENES.general;
}
