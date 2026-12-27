export type BrandSlug = "orvel" | "veyrun" | "liserelle";
type Visual = { handle: string; name: string; editorial: string; short: string; art: string; alt: string; spec: string[] };
export type Brand = {
  slug: BrandSlug; name: string; wordmark: string; tagline: string; label: string;
  headline: string[]; introduction: string; collectionTitle: string; collectionDescription: string;
  storyHeadline: string; storyBody: string; storyNumber: string; heroCaption: string;
  visuals: Visual[]; note: string; other: BrandSlug;
};
const orvel: Brand = {
  slug:"orvel", name:"ORVÉL", wordmark:"ORVÉL", tagline:"Objects of sound", label:"01 / THE LISTENING COLLECTION",
  headline:["Sound.","In its purest form."],
  introduction:"A quiet presence. An extraordinary listening experience. Thoughtfully designed audio objects for the spaces you call home.",
  collectionTitle:"Designed to be heard.",
  collectionDescription:"Three objects. One pursuit: sound without distraction.",
  storyHeadline:"Less noise. More feeling.",
  storyBody:"We believe an object earns its place in a room through the experience it creates. Our fictional design collection explores pure geometry, tactile materials and intentional simplicity.",
  storyNumber:"01 — 03", heroCaption:"ARC ONE / STUDY IN FORM 001",
  visuals:[
    {handle:"orvel-arc-one",name:"Arc One",editorial:"The room, reimagined.",short:"Sculptural wireless speaker",art:"/art/arc.svg",alt:"Graphite sculptural wireless speaker on an ivory plinth",spec:["Sculptural wraparound silhouette","Woven grille detail","Minimal tactile controls"]},
    {handle:"orvel-halo-headphones",name:"Halo Headphones",editorial:"Make room for silence.",short:"Over-ear listening object",art:"/art/halo.svg",alt:"Graphite and ivory over-ear headphones suspended in warm studio light",spec:["Over-ear silhouette","Soft cushion design study","Folded metal detailing"]},
    {handle:"orvel-form-dock",name:"Form Dock",editorial:"A place for the everyday.",short:"Minimal desk charging object",art:"/art/dock.svg",alt:"Precision aluminium charging dock with a warm stone backdrop",spec:["Compact desktop footprint","Machined texture detail","Soft radiused form"]},
  ],
  note:"Concept collection • Fictional products", other:"veyrun"
};
const veyrun: Brand = {
  slug:"veyrun", name:"VEYRUN", wordmark:"VEYRUN.", tagline:"Built for the spaces between",label:"FIELD NOTES / SERIES 01",
  headline:["GO","FURTHER."],
  introduction:"Not everything needs a road. Purpose-driven equipment concepts for the restless, the remote and the moments in between.",
  collectionTitle:"The field collection.",
  collectionDescription:"A considered kit for movement beyond the ordinary.",
  storyHeadline:"Follow the contour.",
  storyBody:"The VEYRUN concept takes its cues from terrain, weather and the distance between waypoints. Every shape is a study in utility. Every material is a deliberate design decision.",
  storyNumber:"46° N / 08° E", heroCaption:"TRAVERSE 28 / FIELD EQUIPMENT 01",
  visuals:[
    {handle:"veyrun-traverse-28",name:"Traverse 28",editorial:"Pack light. Go far.",short:"Technical daypack",art:"/art/traverse.svg",alt:"Olive technical backpack against an alpine-inspired landscape",spec:["28-litre design concept","Compression strap study","Contoured back-panel design"]},
    {handle:"veyrun-meridian-shell",name:"Meridian Shell",editorial:"Move with the weather.",short:"All-weather shell concept",art:"/art/meridian.svg",alt:"Ochre and black technical shell jacket on textured dark slate",spec:["Articulated hood concept","Seam and panel geometry","Adjustable silhouette"]},
    {handle:"veyrun-ridge-flask",name:"Ridge Flask",editorial:"Made for the long route.",short:"Insulated field flask concept",art:"/art/ridge.svg",alt:"Matte olive insulated flask with a sculpted cap on a granite-inspired background",spec:["Insulated vessel design study","High-grip cap","Compact field-ready form"]},
  ],
  note:"Concept equipment • No physical goods", other:"orvel"
};
const liserelle: Brand = {
 slug:"liserelle",name:"LISERELLE",wordmark:"LISERELLE",tagline:"Atelier de personnalisation",label:"L’ESPRIT DE L’ATELIER",
 headline:["Une trousse.","Une signature."],introduction:"Inspirée du geste artisanal, la trousse se compose à la commande. Des rayures délicates, un prénom, un fil choisi avec soin.",
 collectionTitle:"Votre trousse brodée.",collectionDescription:"Composez une attention singulière.",storyHeadline:"Le soin du détail. Le plaisir du sur-mesure.",storyBody:"Une attention pensée pour une personne, pas pour tout le monde.",storyNumber:"01",heroCaption:"APERÇU EN DIRECT",note:"Prototype · Aucun paiement réel",other:"orvel",
 visuals:[{handle:"liserelle-personalized-pouch",name:"Trousse brodée personnalisée",editorial:"Une trousse. Une signature.",short:"Rose rayé · Réf. Red",art:"/liserelle/pouch-base.webp",alt:"Illustration originale de trousse rose rayée",spec:["26,5 × 17 × 6,5 cm · Dimensions fournisseur","26 teintes du nuancier (approximatives)","Prénom de 1 à 16 caractères"]}]
};
export const brandSlugs = ["orvel","veyrun","liserelle"] as const;
export const brands = { orvel, veyrun, liserelle };
export function isBrandSlug(value: string): value is BrandSlug { return Object.hasOwn(brands,value) }
export function getBrand(value: BrandSlug): Brand { return brands[value]; }
export function visualFor(brand: BrandSlug, handle: string) { return brands[brand].visuals.find(v=>v.handle===handle); }
