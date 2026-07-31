export type LegalSection = {
  id: string;
  title: string;
  paragraphs: string[];
};

export type LegalDoc = {
  code: string;
  version: string;
  effectiveDate: string;
  status: string;
  publisher: string;
  title: string;
  subtitle: string;
  intro: string[];
  sections: LegalSection[];
};
