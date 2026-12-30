import {z} from 'genkit';

export const GenerateOutfitImageInputSchema = z.object({
  itemDescription: z.string().describe('A detailed description of the complete outfit to be generated.'),
  gender: z.enum(['Homme', 'Femme']).optional().describe("The user's gender, to tailor the outfit model."),
  category: z.enum(['haut', 'bas', 'chaussures', 'accessoires', 'model', 'full_look']).optional().describe('The outfit part category for single-item enforcement.'),
  occasion: z.string().optional().describe('Occasion label such as Posé Chic, Professionnel, or Décontracté / Sport.'),
  dayPace: z.enum(['Semaine', 'Weekend']).optional().describe('Workday vs weekend context.'),
  weatherLabel: z.string().optional().describe('Weather description such as Nuageux / Couvert or Ensoleillé.'),
  heightCm: z.number().optional().describe("User's height in centimeters for silhouette adaptation."),
  weightKg: z.number().optional().describe("User's weight in kilograms for silhouette adaptation."),
});
export type GenerateOutfitImageInput = z.infer<typeof GenerateOutfitImageInputSchema>;

export const GenerateOutfitImageOutputSchema = z.object({
  imageDataUri: z.string().describe("An image of the complete outfit as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."),
});
export type GenerateOutfitImageOutput = z.infer<typeof GenerateOutfitImageOutputSchema>;
