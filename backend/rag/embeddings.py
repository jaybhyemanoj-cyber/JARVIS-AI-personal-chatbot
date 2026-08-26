import math
import re

class Embeddings:
    """
    Lightweight term frequency / vector similarity embedding tool for document searching.
    """
    @staticmethod
    def get_terms(text):
        return re.findall(r'\w+', text.lower())

    @classmethod
    def similarity(cls, text1, text2):
        terms1 = set(cls.get_terms(text1))
        terms2 = set(cls.get_terms(text2))
        if not terms1 or not terms2:
            return 0.0
        intersection = terms1.intersection(terms2)
        return len(intersection) / math.sqrt(len(terms1) * len(terms2))
