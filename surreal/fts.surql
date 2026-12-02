DEFINE ANALYZER taley_analyzer TOKENIZERS blank, class FILTERS lowercase, ascii, snowball(english);
DEFINE INDEX idx_bio_search ON TABLE node FIELDS payload.biography SEARCH ANALYZER taley_analyzer;
DEFINE INDEX idx_desc_search ON TABLE node FIELDS payload.description SEARCH ANALYZER taley_analyzer;
