//! Pure-Rust Persian/Arabic contextual shaping (Presentation Forms-A/B) and visual RTL reordering
//! for immediate-mode GUIs (`egui`) that do not include HarfBuzz / FriBidi shaping natively.

#[derive(Clone, Copy)]
struct Forms {
    isolated: char,
    final_f: char,
    initial: Option<char>,
    medial: Option<char>,
}

fn letter_forms(ch: char) -> Option<Forms> {
    let f = match ch {
        '\u{0622}' => Forms { isolated: '\u{FE81}', final_f: '\u{FE82}', initial: None, medial: None }, // آ
        '\u{0623}' => Forms { isolated: '\u{FE83}', final_f: '\u{FE84}', initial: None, medial: None }, // أ
        '\u{0624}' => Forms { isolated: '\u{FE85}', final_f: '\u{FE86}', initial: None, medial: None }, // ؤ
        '\u{0625}' => Forms { isolated: '\u{FE87}', final_f: '\u{FE88}', initial: None, medial: None }, // إ
        '\u{0626}' => Forms { isolated: '\u{FE89}', final_f: '\u{FE8A}', initial: Some('\u{FE8B}'), medial: Some('\u{FE8C}') }, // ئ
        '\u{0627}' => Forms { isolated: '\u{FE8D}', final_f: '\u{FE8E}', initial: None, medial: None }, // ا
        '\u{0628}' => Forms { isolated: '\u{FE8F}', final_f: '\u{FE90}', initial: Some('\u{FE91}'), medial: Some('\u{FE92}') }, // ب
        '\u{0629}' => Forms { isolated: '\u{FE93}', final_f: '\u{FE94}', initial: None, medial: None }, // ة
        '\u{062A}' => Forms { isolated: '\u{FE95}', final_f: '\u{FE96}', initial: Some('\u{FE97}'), medial: Some('\u{FE98}') }, // ت
        '\u{062B}' => Forms { isolated: '\u{FE99}', final_f: '\u{FE9A}', initial: Some('\u{FE9B}'), medial: Some('\u{FE9C}') }, // ث
        '\u{062C}' => Forms { isolated: '\u{FE9D}', final_f: '\u{FE9E}', initial: Some('\u{FE9F}'), medial: Some('\u{FEA0}') }, // ج
        '\u{062D}' => Forms { isolated: '\u{FEA1}', final_f: '\u{FEA2}', initial: Some('\u{FEA3}'), medial: Some('\u{FEA4}') }, // ح
        '\u{062E}' => Forms { isolated: '\u{FEA5}', final_f: '\u{FEA6}', initial: Some('\u{FEA7}'), medial: Some('\u{FEA8}') }, // خ
        '\u{062F}' => Forms { isolated: '\u{FEA9}', final_f: '\u{FEAA}', initial: None, medial: None }, // د
        '\u{0630}' => Forms { isolated: '\u{FEAB}', final_f: '\u{FEAC}', initial: None, medial: None }, // ذ
        '\u{0631}' => Forms { isolated: '\u{FEAD}', final_f: '\u{FEAE}', initial: None, medial: None }, // ر
        '\u{0632}' => Forms { isolated: '\u{FEAF}', final_f: '\u{FEB0}', initial: None, medial: None }, // ز
        '\u{0633}' => Forms { isolated: '\u{FEB1}', final_f: '\u{FEB2}', initial: Some('\u{FEB3}'), medial: Some('\u{FEB4}') }, // س
        '\u{0634}' => Forms { isolated: '\u{FEB5}', final_f: '\u{FEB6}', initial: Some('\u{FEB7}'), medial: Some('\u{FEB8}') }, // ش
        '\u{0635}' => Forms { isolated: '\u{FEB9}', final_f: '\u{FEBA}', initial: Some('\u{FEBB}'), medial: Some('\u{FEBC}') }, // ص
        '\u{0636}' => Forms { isolated: '\u{FEBD}', final_f: '\u{FEBE}', initial: Some('\u{FEBF}'), medial: Some('\u{FEC0}') }, // ض
        '\u{0637}' => Forms { isolated: '\u{FEC1}', final_f: '\u{FEC2}', initial: Some('\u{FEC3}'), medial: Some('\u{FEC4}') }, // ط
        '\u{0638}' => Forms { isolated: '\u{FEC5}', final_f: '\u{FEC6}', initial: Some('\u{FEC7}'), medial: Some('\u{FEC8}') }, // ظ
        '\u{0639}' => Forms { isolated: '\u{FEC9}', final_f: '\u{FECA}', initial: Some('\u{FECB}'), medial: Some('\u{FECC}') }, // ع
        '\u{063A}' => Forms { isolated: '\u{FECD}', final_f: '\u{FECE}', initial: Some('\u{FECF}'), medial: Some('\u{FED0}') }, // غ
        '\u{0641}' => Forms { isolated: '\u{FED1}', final_f: '\u{FED2}', initial: Some('\u{FED3}'), medial: Some('\u{FED4}') }, // ف
        '\u{0642}' => Forms { isolated: '\u{FED5}', final_f: '\u{FED6}', initial: Some('\u{FED7}'), medial: Some('\u{FED8}') }, // ق
        '\u{0643}' | '\u{06A9}' => Forms { isolated: '\u{FB8E}', final_f: '\u{FB8F}', initial: Some('\u{FB90}'), medial: Some('\u{FB91}') }, // ک
        '\u{0644}' => Forms { isolated: '\u{FEDD}', final_f: '\u{FEDE}', initial: Some('\u{FEDF}'), medial: Some('\u{FEE0}') }, // ل
        '\u{0645}' => Forms { isolated: '\u{FEE1}', final_f: '\u{FEE2}', initial: Some('\u{FEE3}'), medial: Some('\u{FEE4}') }, // م
        '\u{0646}' => Forms { isolated: '\u{FEE5}', final_f: '\u{FEE6}', initial: Some('\u{FEE7}'), medial: Some('\u{FEE8}') }, // ن
        '\u{0647}' => Forms { isolated: '\u{FEE9}', final_f: '\u{FEEA}', initial: Some('\u{FEEB}'), medial: Some('\u{FEEC}') }, // ه
        '\u{0648}' => Forms { isolated: '\u{FEED}', final_f: '\u{FEEE}', initial: None, medial: None }, // و
        '\u{0649}' | '\u{064A}' | '\u{06CC}' => Forms { isolated: '\u{FBFC}', final_f: '\u{FBFD}', initial: Some('\u{FBFE}'), medial: Some('\u{FBFF}') }, // ی
        '\u{067E}' => Forms { isolated: '\u{FB56}', final_f: '\u{FB57}', initial: Some('\u{FB58}'), medial: Some('\u{FB59}') }, // پ
        '\u{0686}' => Forms { isolated: '\u{FB7A}', final_f: '\u{FB7B}', initial: Some('\u{FB7C}'), medial: Some('\u{FB7D}') }, // چ
        '\u{0698}' => Forms { isolated: '\u{FB8A}', final_f: '\u{FB8B}', initial: None, medial: None }, // ژ
        '\u{06AF}' => Forms { isolated: '\u{FB92}', final_f: '\u{FB93}', initial: Some('\u{FB94}'), medial: Some('\u{FB95}') }, // گ
        '\u{0640}' => Forms { isolated: '\u{0640}', final_f: '\u{0640}', initial: Some('\u{0640}'), medial: Some('\u{0640}') }, // ـ
        _ => return None,
    };
    Some(f)
}

fn is_arabic_script(ch: char) -> bool {
    matches!(ch as u32, 0x0600..=0x06FF | 0x0750..=0x077F | 0xFB50..=0xFDFF | 0xFE70..=0xFEFF)
}

fn is_transparent(ch: char) -> bool {
    matches!(ch as u32, 0x064B..=0x065F | 0x0670 | 0x06D6..=0x06ED)
}

fn is_ltr_char(ch: char) -> bool {
    ch.is_ascii_alphanumeric()
        || matches!(ch, '.' | '_' | '-' | '/' | '\\' | ':' | '+' | '%' | '@' | '=' | '&')
        || matches!(ch as u32, 0x06F0..=0x06F9 | 0x0660..=0x0669)
}

fn mirror_bracket(ch: char) -> char {
    match ch {
        '(' => ')',
        ')' => '(',
        '[' => ']',
        ']' => '[',
        '{' => '}',
        '}' => '{',
        '«' => '»',
        '»' => '«',
        '<' => '>',
        '>' => '<',
        _ => ch,
    }
}

fn lam_alef(alef: char) -> Option<(char, char)> {
    match alef {
        '\u{0622}' => Some(('\u{FEF5}', '\u{FEF6}')),
        '\u{0623}' => Some(('\u{FEF7}', '\u{FEF8}')),
        '\u{0625}' => Some(('\u{FEF9}', '\u{FEFA}')),
        '\u{0627}' => Some(('\u{FEFB}', '\u{FEFC}')),
        _ => None,
    }
}

fn shape_arabic_word(chars: &[char]) -> Vec<char> {
    let mut out = Vec::with_capacity(chars.len());
    let mut i = 0;

    let prev_joins_next = |idx: usize| -> bool {
        let mut p = idx;
        while p > 0 {
            p -= 1;
            let c = chars[p];
            if is_transparent(c) {
                continue;
            }
            if c == '\u{200C}' {
                return false;
            }
            return letter_forms(c).is_some_and(|f| f.initial.is_some());
        }
        false
    };

    let next_joins_prev = |idx: usize| -> bool {
        let mut n = idx + 1;
        while n < chars.len() {
            let c = chars[n];
            if is_transparent(c) {
                n += 1;
                continue;
            }
            if c == '\u{200C}' {
                return false;
            }
            return letter_forms(c).is_some();
        }
        false
    };

    while i < chars.len() {
        let ch = chars[i];
        if ch == '\u{200C}' || ch == '\u{200D}' {
            i += 1;
            continue;
        }
        if is_transparent(ch) {
            out.push(ch);
            i += 1;
            continue;
        }

        // Lam-Alef ligature
        if ch == '\u{0644}' && i + 1 < chars.len() {
            if let Some((iso, fin)) = lam_alef(chars[i + 1]) {
                out.push(if prev_joins_next(i) { fin } else { iso });
                i += 2;
                continue;
            }
        }

        if let Some(forms) = letter_forms(ch) {
            let join_prev = prev_joins_next(i);
            let join_next = next_joins_prev(i);
            let shaped = match (join_prev, join_next) {
                (true, true) => forms.medial.unwrap_or(forms.final_f),
                (true, false) => forms.final_f,
                (false, true) => forms.initial.unwrap_or(forms.isolated),
                (false, false) => forms.isolated,
            };
            out.push(shaped);
        } else {
            out.push(mirror_bracket(ch));
        }
        i += 1;
    }

    out
}

/// Shape Persian text and reorder each line visually from right to left for `egui`.
/// If the line contains no Arabic/Persian characters, returns it untouched.
pub fn fa(input: &str) -> String {
    if !input.chars().any(is_arabic_script) {
        return input.to_string();
    }

    input
        .split('\n')
        .map(shape_rtl_line)
        .collect::<Vec<_>>()
        .join("\n")
}

fn shape_rtl_line(line: &str) -> String {
    if !line.chars().any(is_arabic_script) {
        return line.to_string();
    }

    let chars: Vec<char> = line.chars().collect();
    // Split line into runs: LTR (numbers/Latin/paths) vs RTL/neutral.
    #[derive(Clone)]
    enum Run {
        Rtl(Vec<char>),
        Ltr(Vec<char>),
    }

    let mut runs: Vec<Run> = Vec::new();
    let mut i = 0;
    while i < chars.len() {
        let ch = chars[i];
        if ch.is_ascii_alphanumeric() || matches!(ch as u32, 0x06F0..=0x06F9 | 0x0660..=0x0669) {
            let mut buf = Vec::new();
            while i < chars.len() && is_ltr_char(chars[i]) {
                buf.push(chars[i]);
                i += 1;
            }
            // Trim trailing punctuation like '.' or ':' from LTR run if not surrounded by alnum.
            let mut trailing = Vec::new();
            while let Some(&last) = buf.last() {
                if matches!(last, '.' | ':' | '-' | '/' | '\\') {
                    trailing.push(buf.pop().unwrap());
                } else {
                    break;
                }
            }
            runs.push(Run::Ltr(buf));
            if !trailing.is_empty() {
                trailing.reverse();
                runs.push(Run::Rtl(trailing));
            }
        } else {
            let mut buf = Vec::new();
            while i < chars.len()
                && !(chars[i].is_ascii_alphanumeric()
                    || matches!(chars[i] as u32, 0x06F0..=0x06F9 | 0x0660..=0x0669))
            {
                buf.push(chars[i]);
                i += 1;
            }
            runs.push(Run::Rtl(buf));
        }
    }

    // Reverse run order for RTL paragraph base direction.
    let mut visual = String::with_capacity(line.len());
    for run in runs.into_iter().rev() {
        match run {
            Run::Ltr(buf) => {
                for c in buf {
                    visual.push(c);
                }
            }
            Run::Rtl(buf) => {
                let shaped = shape_arabic_word(&buf);
                for c in shaped.into_iter().rev() {
                    visual.push(c);
                }
            }
        }
    }
    visual
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_ascii_untouched() {
        assert_eq!(fa("SQL Server 127.0.0.1:1433"), "SQL Server 127.0.0.1:1433");
    }

    #[test]
    fn shapes_hamoon_and_lam_alef() {
        let s = fa("هامون");
        assert_ne!(s, "هامون");
        assert!(s.chars().any(|c| matches!(c as u32, 0xFB50..=0xFEFF)));

        let la = fa("لا");
        assert_eq!(la, "\u{FEFB}");
    }

    #[test]
    fn preserves_embedded_latin_order() {
        let s = fa("فایل .abn آماده است");
        assert!(s.contains("abn"));
    }

    #[test]
    fn handles_zwnj_correctly() {
        let s = fa("می‌شود");
        assert!(!s.contains('\u{200C}'));
        // ی should be final form (not joining ش across ZWNJ)
        assert!(s.contains('\u{FBFD}'));
    }
}
