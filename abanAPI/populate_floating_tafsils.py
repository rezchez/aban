import logging
from sqlalchemy import text
from adapters.db.session import SessionLocal
from adapters.db.models.floating_tafsil import FloatingTafsil

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("populate_tafsils")

BUSINESS_ID = 6677

def run():
    db = SessionLocal()
    try:
        # Step 1: Find distinct tafsil 2 items from document_lines extra_info
        logger.info("Extracting distinct Tafsil 2 items...")
        res_t2 = db.execute(text("""
            SELECT DISTINCT 
                dl.extra_info->>'tafsil2_code' AS code,
                dl.extra_info->>'tafsil2_name' AS name
            FROM document_lines dl
            JOIN documents d ON d.id = dl.document_id
            WHERE d.business_id = :biz_id
              AND (dl.extra_info->>'tafsil2_name') IS NOT NULL
              AND (dl.extra_info->>'tafsil2_name') NOT IN ('', '0', 'None')
            ORDER BY code;
        """), {"biz_id": BUSINESS_ID}).fetchall()

        t2_map = {} # code -> id
        logger.info(f"Found {len(res_t2)} distinct Tafsil 2 items.")
        for row in res_t2:
            code = str(row.code).strip()
            name = str(row.name).strip()
            existing = db.query(FloatingTafsil).filter(
                FloatingTafsil.business_id == BUSINESS_ID,
                FloatingTafsil.level == 2,
                FloatingTafsil.code == code
            ).first()
            if not existing:
                ft = FloatingTafsil(
                    business_id=BUSINESS_ID,
                    level=2,
                    code=code,
                    name=name,
                    description=f"مدرسه / مرکز (سطح ۲)",
                    is_active=True
                )
                db.add(ft)
                db.flush()
                t2_map[code] = ft.id
                logger.info(f"Created Tafsil 2: {code} - {name} (ID: {ft.id})")
            else:
                t2_map[code] = existing.id

        # Step 2: Find distinct tafsil 3 items from document_lines extra_info
        logger.info("Extracting distinct Tafsil 3 items...")
        res_t3 = db.execute(text("""
            SELECT DISTINCT 
                dl.extra_info->>'tafsil3_code' AS code,
                dl.extra_info->>'tafsil3_name' AS name
            FROM document_lines dl
            JOIN documents d ON d.id = dl.document_id
            WHERE d.business_id = :biz_id
              AND (dl.extra_info->>'tafsil3_name') IS NOT NULL
              AND (dl.extra_info->>'tafsil3_name') NOT IN ('', '0', 'None')
            ORDER BY code;
        """), {"biz_id": BUSINESS_ID}).fetchall()

        t3_map = {} # code -> id
        logger.info(f"Found {len(res_t3)} distinct Tafsil 3 items.")
        for row in res_t3:
            code = str(row.code).strip()
            name = str(row.name).strip()
            existing = db.query(FloatingTafsil).filter(
                FloatingTafsil.business_id == BUSINESS_ID,
                FloatingTafsil.level == 3,
                FloatingTafsil.code == code
            ).first()
            if not existing:
                ft = FloatingTafsil(
                    business_id=BUSINESS_ID,
                    level=3,
                    code=code,
                    name=name,
                    description=f"سال تحصیلی / دوره (سطح ۳)",
                    is_active=True
                )
                db.add(ft)
                db.flush()
                t3_map[code] = ft.id
                logger.info(f"Created Tafsil 3: {code} - {name} (ID: {ft.id})")
            else:
                t3_map[code] = existing.id

        db.commit()

        # Step 3: Link document_lines to tafsil2_id and tafsil3_id via SQL for speed
        logger.info("Linking document_lines to Tafsil 2...")
        upd_t2 = db.execute(text("""
            UPDATE document_lines dl
            SET tafsil2_id = ft.id
            FROM floating_tafsils ft, documents d
            WHERE d.id = dl.document_id
              AND d.business_id = :biz_id
              AND ft.business_id = :biz_id
              AND ft.level = 2
              AND ft.code = (dl.extra_info->>'tafsil2_code')
              AND dl.extra_info->>'tafsil2_code' NOT IN ('', '0', 'None');
        """), {"biz_id": BUSINESS_ID})
        logger.info(f"Updated {upd_t2.rowcount} lines with Tafsil 2.")

        logger.info("Linking document_lines to Tafsil 3...")
        upd_t3 = db.execute(text("""
            UPDATE document_lines dl
            SET tafsil3_id = ft.id
            FROM floating_tafsils ft, documents d
            WHERE d.id = dl.document_id
              AND d.business_id = :biz_id
              AND ft.business_id = :biz_id
              AND ft.level = 3
              AND ft.code = (dl.extra_info->>'tafsil3_code')
              AND dl.extra_info->>'tafsil3_code' NOT IN ('', '0', 'None');
        """), {"biz_id": BUSINESS_ID})
        logger.info(f"Updated {upd_t3.rowcount} lines with Tafsil 3.")

        db.commit()
        logger.info("=== All Tafsil 2 and 3 populated and linked successfully! ===")

    except Exception as e:
        db.rollback()
        logger.error(f"Error: {e}", exc_info=True)
    finally:
        db.close()

if __name__ == "__main__":
    run()
