/* Tutorials - Simplified with Box Headers & Agroindustry Examples */

function ExpertTutorials({ method = 'AHP' }) {
  const { lang } = useLanguage();
  const isId = lang === 'id';
  const Header = ({ children }) => (
    <div className="rounded-lg p-3 bg-blue-600 dark:bg-blue-700 mb-3 shadow-md">
      <h3 className="font-semibold text-[14px] text-white">{children}</h3>
    </div>
  );

  const content = {
    AHP: {
      overview: (
        <div className="space-y-4">
          <div>
            <h2 className="font-semibold text-[15px] text-ink-900 dark:text-ink-50 mb-3">{tx("Apa itu AHP?")}</h2>
            <p className="text-[13px] text-ink-700 dark:text-ink-300 leading-relaxed mb-3">{tx("AHP membandingkan dua item sekaligus pakai skala 1-9 untuk tentukan mana lebih penting. Fokus satu perbandingan di satu waktu membuat penilaian lebih akurat.")}</p>
            <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
              <p className="text-[12px] text-blue-900 dark:text-blue-100"><b>{tx("Skala 1-9:")}</b> {tx("1=sama penting, 3=sedikit lebih penting, 5=lebih penting, 7=sangat penting, 9=mutlak penting")}</p>
            </div>
          </div>
          <Header>{tx("Cara Mengisi")}</Header>
          <ol className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2 list-decimal list-inside">
            <li>{tx("Baca pertanyaan: \"Item A vs B, mana lebih penting?\"")}</li>
            <li>{tx("Tentukan yang lebih penting dan intensitasnya (1-9)")}</li>
            <li>{tx("Geser slider sesuai nilai pilihan Anda")}</li>
            <li>{tx("Lanjut ke perbandingan berikutnya")}</li>
            <li>{tx("Periksa CR (Consistency Ratio) real-time")}</li>
            <li>{tx("Klik Submit setelah semua selesai dan CR baik")}</li>
          </ol>
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
            <p className="text-[12px] text-amber-900 dark:text-amber-100"><b>{tx("Tips:")}</b> {tx("Konsisten dalam penilaian. Jika A > B dan B > C, maka A > C. Kalau tidak, CR akan tinggi.")}</p>
          </div>
        </div>
      ),
      cr: (
        <div className="space-y-3">
          <Header>Consistency Ratio (CR)</Header>
          <p className="text-[13px] text-ink-700 dark:text-ink-300 mb-3">{tx("CR mengukur konsistensi penilaian Anda. Semakin kecil CR, semakin konsisten. Sistem hitung CR real-time saat Anda isi.")}</p>
          <div className="space-y-2">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800">
              <div className="text-[13px] font-semibold text-green-700 dark:text-green-100">CR ≤ 0.10</div>
              <div className="text-[12px] text-green-900/80 dark:text-green-100/80">{tx("Sempurna")}</div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800">
              <div className="text-[13px] font-semibold text-yellow-700 dark:text-yellow-100">0.10 - 0.15</div>
              <div className="text-[12px] text-yellow-900/80 dark:text-yellow-100/80">{tx("Boleh lanjut")}</div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
              <div className="text-[13px] font-semibold text-red-700 dark:text-red-100">CR &gt; 0.15</div>
              <div className="text-[12px] text-red-900/80 dark:text-red-100/80">{tx("Perlu diperbaiki")}</div>
            </div>
          </div>
        </div>
      ),
      example: (
        <div className="bg-blue-50 dark:bg-blue-950/30 border-2 border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <Header>{tx("Contoh: Memilih Varietas Padi")}</Header>
          <p className="text-[12px] text-blue-900/80 dark:text-blue-100/80 leading-relaxed">{tx("Petani ingin pilih varietas padi terbaik. Ada 3 pilihan varietas. Pakar harus bandingkan berdasarkan: Hasil Panen, Tahan Hama, Harga Benih. Pakar bandingkan dua-dua: \"Hasil Panen vs Tahan Hama?\" Jawab nilai 5 (Hasil Panen lebih penting). Lalu \"Tahan Hama vs Harga Benih?\" Sistem hitung bobot setiap kriteria, lalu ranking varietas. Hasilnya: Varietas A 45%, B 35%, C 20%. Petani pilih Varietas A.")}</p>
        </div>
      ),
    },
    'Fuzzy AHP': {
      overview: (
        <div className="space-y-4">
          <div>
            <h2 className="font-semibold text-[15px] text-ink-900 dark:text-ink-50 mb-3">{tx("Apa itu Fuzzy AHP?")}</h2>
            <p className="text-[13px] text-ink-700 dark:text-ink-300 leading-relaxed mb-3">{tx("Seperti AHP tapi Anda kasih RENTANG nilai (L,M,U) alih-alih satu nilai pasti. Cocok ketika tidak 100% yakin dengan penilaian.")}</p>
            <div className="bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 rounded-lg p-3">
              <p className="text-[12px] text-purple-900/80 dark:text-purple-100/80"><b>{tx("L=Lower (pesimis), M=Mode (normal), U=Upper (optimis)")}</b><br/>{tx("Contoh: L=2, M=5, U=8 berarti \"antara 2-8, tapi saya pikir 5\"")}</p>
            </div>
          </div>
          <Header>{tx("Cara Mengisi")}</Header>
          <ol className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2 list-decimal list-inside">
            <li>{tx("Tentukan nilai TERENDAH (L) yang masuk akal")}</li>
            <li>{tx("Tentukan nilai TERTINGGI (U) yang masuk akal")}</li>
            <li>{tx("Tentukan nilai PALING MUNGKIN (M) — harus antara L dan U")}</li>
            <li>{tx("Rentang sempit = yakin; rentang lebar = kurang yakin")}</li>
            <li>{tx("Submit setelah semua terisi")}</li>
          </ol>
        </div>
      ),
      example: (
        <div className="bg-purple-50 dark:bg-purple-950/30 border-2 border-purple-200 dark:border-purple-800 rounded-lg p-4">
          <Header>{tx("Contoh: Memilih Jenis Pupuk")}</Header>
          <p className="text-[12px] text-purple-900/80 dark:text-purple-100/80 leading-relaxed">{tx("Petani mau pilih pupuk: Organik, Kimia, Campuran. Pakar tidak 100% yakin dengan nilai pasti (pasar berfluktuasi). Pakar bandingkan Organik vs Kimia: \"Mana lebih penting untuk hasil jangka panjang?\" Isi rentang L=2, M=5, U=8 (tidak pasti antara 2-8, tapi pikir 5). Sistem calculate dengan fuzzy logic. Hasil bukan satu nilai tapi range: Organik 25-35%, Kimia 30-40%, Campuran 28-40%. Petani tahu ada ketidakpastian dan bisa plan dengan lebih flexible.")}</p>
        </div>
      ),
    },
    ANP: {
      overview: (
        <div className="space-y-4">
          <div>
            <h2 className="font-semibold text-[15px] text-ink-900 dark:text-ink-50 mb-3">{tx("Apa itu ANP?")}</h2>
            <p className="text-[13px] text-ink-700 dark:text-ink-300 leading-relaxed mb-3">{tx("Seperti AHP, tapi MENANGANI DEPENDENSI antar kriteria. Kriteria bisa saling mempengaruhi. Hasil lebih akurat untuk keputusan kompleks.")}</p>
            <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-lg p-3">
              <p className="text-[12px] text-orange-900/80 dark:text-orange-100/80"><b>{tx("Contoh dependensi:")}</b> {tx("Biaya pupuk mempengaruhi Hasil Panen (biaya tinggi = biasanya kualitas lebih baik = hasil lebih tinggi)")}</p>
            </div>
          </div>
          <Header>{tx("Cara Mengisi")}</Header>
          <p className="text-[13px] text-ink-700 dark:text-ink-300 mb-3">{tx("SAMA SEPERTI AHP — bandingkan dua item dengan skala 1-9. Perbedaannya: Sistem otomatis hitung network effect dari dependensi kriteria.")}</p>
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
            <p className="text-[12px] text-amber-900/80 dark:text-amber-100/80"><b>{tx("Hasil bisa berbeda dari AHP")}</b> {tx("karena mempertimbangkan dependensi antar kriteria.")}</p>
          </div>
        </div>
      ),
      example: (
        <div className="bg-orange-50 dark:bg-orange-950/30 border-2 border-orange-200 dark:border-orange-800 rounded-lg p-4">
          <Header>{tx("Contoh: Memilih Sistem Irigasi")}</Header>
          <p className="text-[12px] text-orange-900/80 dark:text-orange-100/80 leading-relaxed">{tx("Petani mau pilih sistem irigasi: Drip, Sprinkler, Flood. Dependensi: Biaya Awal mempengaruhi Efisiensi Air (sistem mahal biasanya lebih efisien). Efisiensi mempengaruhi Hasil Panen. Pakar bandingkan pakai AHP style (1-9), tapi sistem calculate ANP dengan network effect. Hasilnya bisa berbeda: ANP mungkin pilih Drip (mahal tapi efisien → hasil tinggi), sedangkan AHP mungkin pilih Flood (murah). ANP lebih akurat untuk keputusan jangka panjang.")}</p>
        </div>
      ),
    },
    'Fuzzy ANP': {
      overview: (
        <div className="space-y-4">
          <div>
            <h2 className="font-semibold text-[15px] text-ink-900 dark:text-ink-50 mb-3">{tx("Apa itu Fuzzy ANP?")}</h2>
            <p className="text-[13px] text-ink-700 dark:text-ink-300 leading-relaxed mb-3">{tx("Kombinasi PALING LENGKAP: Anda kasih RENTANG nilai (Fuzzy) DENGAN mempertimbangkan DEPENDENSI (Network). Paling akurat tapi juga butuh pikiran paling matang.")}</p>
          </div>
          <Header>{tx("Cara Mengisi")}</Header>
          <p className="text-[13px] text-ink-700 dark:text-ink-300 mb-3">{tx("Isi rentang L, M, U untuk setiap perbandingan (seperti Fuzzy AHP). Sistem otomatis hitung dengan fuzzy logic PLUS network effect dependensi.")}</p>
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
            <p className="text-[12px] text-amber-900/80 dark:text-amber-100/80"><b>{tx("Catatan:")}</b> {tx("Gunakan HANYA untuk keputusan SANGAT penting. Untuk keputusan sederhana, AHP saja sudah cukup.")}</p>
          </div>
        </div>
      ),
      example: (
        <div className="bg-pink-50 dark:bg-pink-950/30 border-2 border-pink-200 dark:border-pink-800 rounded-lg p-4">
          <Header>{tx("Contoh: Investasi Agribisnis (Besar)")}</Header>
          <p className="text-[12px] text-pink-900/80 dark:text-pink-100/80 leading-relaxed">{tx("Investor besar mau invest di agribisnis: Padi, Sayuran, Ternak. Investasi miliaran rupiah. Ada ketidakpastian market & dependensi kompleks: Harga berfluktuasi, Supply chain mempengaruhi Profit, Risiko berpengaruh Return. Pakar isi rentang L,M,U untuk setiap penilaian (karena uncertain). Sistem calculate dengan fuzzy logic + network effect. Hasil: bukan satu number tapi range dengan uncertainty. Investor tahu risk-return profile dan bisa decide lebih informed.")}</p>
        </div>
      ),
    },
    'ISM-MICMAC': {
      overview: (
        <div className="space-y-4">
          <div>
            <h2 className="font-semibold text-[15px] text-ink-900 dark:text-ink-50 mb-3">
              {isId ? "Apa itu ISM-MICMAC?" : "What is ISM-MICMAC?"}
            </h2>
            <p className="text-[13px] text-ink-700 dark:text-ink-300 leading-relaxed mb-3">
              {isId
                ? "Interpretive Structural Modeling (ISM) memetakan hubungan sebab-akibat antar faktor kompleks menjadi hierarki bertingkat, sedangkan MICMAC mengelompokkan faktor berdasarkan Daya Dorong (Driver Power) dan Ketergantungan (Dependence Power)."
                : "Interpretive Structural Modeling (ISM) maps directional relationships among complex factors into a multi-level hierarchy, while MICMAC classifies each factor by its Driving Power and Dependence Power."}
            </p>
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3 space-y-1 text-[12px] text-emerald-900 dark:text-emerald-100">
              <div><b>V</b> — {isId ? "Elemen baris (i) mempengaruhi elemen kolom (j), bukan sebaliknya" : "Row element (i) influences column element (j), not vice versa"}</div>
              <div><b>A</b> — {isId ? "Elemen kolom (j) mempengaruhi elemen baris (i)" : "Column element (j) influences row element (i)"}</div>
              <div><b>X</b> — {isId ? "Saling mempengaruhi dua arah (i ↔ j)" : "Mutual two-way influence (i ↔ j)"}</div>
              <div><b>O</b> — {isId ? "Tidak ada hubungan langsung antara i dan j" : "No direct relationship between i and j"}</div>
            </div>
          </div>
          <Header>{isId ? "Cara Mengisi Matriks SSIM" : "How to Fill the SSIM Matrix"}</Header>
          <ol className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2 list-decimal list-inside">
            <li>{isId ? "Baca relasi kontekstual yang ditetapkan pembuat kasus (mis. \"mendorong / menghambat\")." : "Read the contextual relation defined by the case creator (e.g. \"drives / leads to\")."}</li>
            <li>{isId ? "Untuk setiap pasangan elemen (i, j), pilih satu simbol: V, A, X, atau O." : "For each pair of elements (i, j), pick one symbol: V, A, X, or O."}</li>
            <li>{isId ? "Tidak ada skor angka 1–9; fokus pada arah pengaruh struktural antar faktor." : "There is no 1–9 numeric scale; focus purely on directional structural influence."}</li>
            <li>{isId ? "Pastikan semua pasangan terisi, lalu klik Submit." : "Ensure all pairs are filled, then click Submit."}</li>
          </ol>
        </div>
      ),
      example: (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-200 dark:border-emerald-800 rounded-lg p-4">
          <Header>{isId ? "Contoh: Memetakan Hambatan Rantai Pasok Agroindustri" : "Example: Mapping Agroindustry Supply Chain Barriers"}</Header>
          <p className="text-[12px] text-emerald-900/85 dark:text-emerald-100/85 leading-relaxed">
            {isId
              ? "Misalkan ada 5 faktor hambatan: Akses Modal, Infrastruktur Dingin, Keterampilan Petani, Standar Mutu, dan Daya Saing Ekspor. Jika Akses Modal mendorong Infrastruktur Dingin, pilih V. Sistem menggabungkan SSIM seluruh pakar menjadi Reachability Matrix (dengan aturan transitivitas), menyusun hierarki level (akar masalah di level terbawah), serta memplot 4 kuadran MICMAC (Autonomous, Dependent, Linkage, Independent)."
              : "Suppose there are 5 barriers: Capital Access, Cold-Chain Infrastructure, Farmer Skills, Quality Standards, and Export Competitiveness. If Capital Access drives Cold-Chain Infrastructure, select V. The system aggregates all expert SSIMs into a Reachability Matrix (with transitivity), partitions hierarchy levels (root drivers at the bottom), and plots the 4 MICMAC quadrants (Autonomous, Dependent, Linkage, Independent)."}
          </p>
        </div>
      ),
    },
  };

  const sections = content[method] || content.AHP;

  return (
    <div className="space-y-6">
      <div>{sections.overview}</div>
      {method === 'AHP' && <div className="border-t border-ink-200 dark:border-ink-800 pt-6">{sections.cr}</div>}
      <div className="border-t border-ink-200 dark:border-ink-800 pt-6">{sections.example}</div>
    </div>
  );
}

// =====================================================
// CREATOR TUTORIALS
// =====================================================

function CreatorTutorials({ method = 'AHP' }) {
  const { lang } = useLanguage();
  const isId = lang === 'id';
  const Header = ({ children }) => (
    <div className="rounded-lg p-3 bg-blue-600 dark:bg-blue-700 mb-3 shadow-md">
      <h3 className="font-semibold text-[14px] text-white">{children}</h3>
    </div>
  );

  const content = {
    AHP: {
      overview: (
        <div className="space-y-4">
          <Header>{tx("Kapan Gunakan AHP?")}</Header>
          <ul className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <li>{tx("✓ Kriteria independen (tidak saling pengaruh)")}</li>
            <li>{tx("✓ Keputusan sederhana sampai menengah")}</li>
            <li>{tx("✓ Pakar yakin dengan penilaian")}</li>
            <li>{tx("✓ Waktu terbatas")}</li>
          </ul>
        </div>
      ),
      setup: (
        <div className="space-y-4">
          <Header>{tx("Setup Kasus AHP")}</Header>
          <div className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <p><b>{tx("1. Struktur:")}</b> {tx("Goal → Kriteria (3-7) → Alternatif (2-5)")}</p>
            <p><b>{tx("2. Pakar:")}</b> {tx("Minimal 2, maksimal 8. Pilih yang sungguh expert.")}</p>
            <p><b>{tx("3. Deadline:")}</b> {tx("1-2 minggu biar pakar berpikir tenang.")}</p>
            <p><b>{tx("4. Instruksi:")}</b> {tx("Jelaskan skala 1-9 dengan contoh konkret.")}</p>
          </div>
        </div>
      ),
      interpret: (
        <div className="space-y-4">
          <Header>{tx("Interpretasi Hasil")}</Header>
          <div className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <p><b>{tx("Ranking:")}</b> {tx("Urutan alternatif dari tertinggi ke terendah.")}</p>
            <p><b>{tx("Bobot Kriteria:")}</b> {tx("Persentase kepentingan setiap kriteria.")}</p>
            <p><b>{tx("CR Agregasi:")}</b> {tx("Rata-rata konsistensi pakar. ≤0.10 baik, >0.15 minta revisi.")}</p>
          </div>
        </div>
      ),
      example: (
        <div className="bg-blue-50 dark:bg-blue-950/30 border-2 border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <Header>{tx("Contoh Kasus: Memilih Supplier Benih Padi")}</Header>
          <p className="text-[12px] text-blue-900/80 dark:text-blue-100/80 leading-relaxed">{tx("Koperasi pertanian ingin pilih supplier benih padi terbaik. Ada 3 supplier kandidat. Kriteria yang penting: Harga Benih, Kualitas Benih, Layanan Purna Jual. Undang 2-3 pakar (ketua koperasi, petani senior, agronomist). Pakar bandingkan dua-dua pakai skala 1-9. Hasilnya: Supplier A ranking 1 (45%), B ranking 2 (35%), C ranking 3 (20%). Bobot kriteria: Harga (25%), Kualitas (50%), Layanan (25%). Keputusan: Pilih Supplier A, atau negosiasi harga dengan B jika ingin kualitas lebih tinggi.")}</p>
        </div>
      ),
    },
    'Fuzzy AHP': {
      overview: (
        <div className="space-y-4">
          <Header>{tx("Kapan Gunakan Fuzzy AHP?")}</Header>
          <ul className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <li>{tx("✓ Ada ketidakpastian dalam penilaian")}</li>
            <li>{tx("✓ Pakar sulit kasih nilai pasti")}</li>
            <li>{tx("✓ Ingin capture variabilitas/uncertainty")}</li>
            <li>{tx("✓ Pakar punya waktu cukup (30-40 menit)")}</li>
          </ul>
        </div>
      ),
      setup: (
        <div className="space-y-4">
          <Header>{tx("Setup Kasus Fuzzy AHP")}</Header>
          <div className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <p><b>{tx("1. Brief Pakar:")}</b> {tx("Jelaskan L,M,U dengan contoh konkret.")}</p>
            <p><b>{tx("2. Pre-Example:")}</b> {tx("Tunjukkan satu contoh perbandingan lengkap dulu.")}</p>
            <p><b>{tx("3. Waktu:")}</b> {tx("Alokasikan 30-40 menit per pakar.")}</p>
            <p><b>{tx("4. Guidance:")}</b> {tx("Rentang sempit = yakin, lebar = kurang yakin.")}</p>
          </div>
        </div>
      ),
      example: (
        <div className="bg-purple-50 dark:bg-purple-950/30 border-2 border-purple-200 dark:border-purple-800 rounded-lg p-4">
          <Header>{tx("Contoh Kasus: Evaluasi Varietas Cabai")}</Header>
          <p className="text-[12px] text-purple-900/80 dark:text-purple-100/80 leading-relaxed">{tx("Petani mau pilih varietas cabai terbaik tapi uncertain dengan market (harga berfluktuasi). Ada 3 varietas: Lokal, Import A, Import B. Kriteria: Hasil Panen, Harga Jual, Tahan Hama, Durasi Panen. Pakar tidak 100% yakin dengan nilai pasti jadi kasih rentang. Contoh: \"Hasil Panen vs Harga Jual?\" Jawab L=2, M=4, U=6 (tidak pasti antara 2-6, pikir 4). Sistem calculate fuzzy logic. Hasil bukan persentase pasti tapi range (misal: Import A 28-38%, Import B 30-42%, Lokal 25-35%). Petani tahu ada uncertainty dan decide dengan lebih hati-hati.")}</p>
        </div>
      ),
    },
    ANP: {
      overview: (
        <div className="space-y-4">
          <Header>{tx("Kapan Gunakan ANP?")}</Header>
          <ul className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <li>{tx("✓ Ada dependensi antar kriteria")}</li>
            <li>{tx("✓ Keputusan kompleks")}</li>
            <li>{tx("✓ Pakar expert di bidangnya")}</li>
            <li>{tx("✓ Ingin hasil comprehensive")}</li>
          </ul>
        </div>
      ),
      setup: (
        <div className="space-y-4">
          <Header>{tx("Setup Kasus ANP")}</Header>
          <div className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <p><b>{tx("1. Define Dependensi:")}</b> {tx("Tentukan kriteria mana saling mempengaruhi.")}</p>
            <p><b>{tx("2. Dokumentasikan KENAPA:")}</b> {tx("Jelaskan logika setiap dependensi.")}</p>
            <p><b>{tx("3. Brief Pakar:")}</b> {tx("Jelaskan network & cara fillnya (input tetap 1-9).")}</p>
            <p><b>{tx("4. Jangan Overdo:")}</b> {tx("Maksimal 3-4 dependensi utama saja.")}</p>
          </div>
        </div>
      ),
      example: (
        <div className="bg-orange-50 dark:bg-orange-950/30 border-2 border-orange-200 dark:border-orange-800 rounded-lg p-4">
          <Header>{tx("Contoh Kasus: Memilih Sistem Pertanian")}</Header>
          <p className="text-[12px] text-orange-900/80 dark:text-orange-100/80 leading-relaxed">{tx("Petani mau pilih sistem: Konvensional, Organik, Precision Farming. Dependensi ada: Biaya Awal mempengaruhi Hasil Panen (investasi tinggi biasanya hasil lebih baik). Hasil mempengaruhi ROI. Pakar bandingkan pakai AHP style (1-9), tapi sistem calculate ANP. Hasilnya beda: ANP mungkin pilih Precision (investasi tinggi tapi ROI bagus jangka panjang), sedangkan AHP mungkin pilih Konvensional (investasi rendah). ANP lebih akurat untuk decision kompleks dengan dependensi.")}</p>
        </div>
      ),
    },
    'Fuzzy ANP': {
      overview: (
        <div className="space-y-4">
          <Header>{tx("Kapan Gunakan Fuzzy ANP?")}</Header>
          <ul className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <li>{tx("✓ Keputusan SANGAT penting (nilai tinggi)")}</li>
            <li>{tx("✓ Ada KEDUA: uncertainty & dependensi")}</li>
            <li>{tx("✓ Pakar senior tersedia")}</li>
            <li>✓ Quality &gt; Speed</li>
          </ul>
        </div>
      ),
      setup: (
        <div className="space-y-4">
          <Header>{tx("Setup Kasus Fuzzy ANP")}</Header>
          <div className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <p><b>{tx("1. Combine Semua:")}</b> {tx("Define dependensi + brief fuzzy L,M,U.")}</p>
            <p><b>{tx("2. Pakar Senior:")}</b> {tx("Gunakan 2-4 pakar sungguh expert.")}</p>
            <p><b>{tx("3. Alokasi Waktu:")}</b> {tx("40+ menit per pakar.")}</p>
            <p><b>{tx("4. Pre-Meeting:")}</b> {tx("Diskusi penjelasan dependensi & konsep fuzzy dulu.")}</p>
          </div>
        </div>
      ),
      example: (
        <div className="bg-pink-50 dark:bg-pink-950/30 border-2 border-pink-200 dark:border-pink-800 rounded-lg p-4">
          <Header>{tx("Contoh Kasus: Investasi Agribisnis Besar (Miliaran)")}</Header>
          <p className="text-[12px] text-pink-900/80 dark:text-pink-100/80 leading-relaxed">{tx("Investor besar invest di agroindustri: Pabrik Pupuk, Peternakan Sapi, Perkebunan Sawit. Investasi miliaran rupiah. Ada uncertainty tinggi (pasar volatile, policy bisa berubah). Ada dependensi kompleks: Harga Input mempengaruhi Margin Profit, Supply Chain mempengaruhi Efficiency, Market Demand mempengaruhi Revenue. Pakar isi rentang L,M,U untuk setiap penilaian. Sistem calculate fuzzy logic + network effect. Hasil: range score dengan uncertainty level. Investor tahu risk-return profile jelas dan bisa negotiate dengan investor lain atau bank lebih confident.")}</p>
        </div>
      ),
    },
    'ISM-MICMAC': {
      overview: (
        <div className="space-y-4">
          <Header>{isId ? "Kapan Menggunakan ISM-MICMAC?" : "When to Use ISM-MICMAC?"}</Header>
          <ul className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <li>{isId ? "✓ Ingin memetakan struktur hubungan antar 3–40 faktor/elemen (bukan sekadar ranking alternatif)" : "✓ Mapping structural relationships across 3–40 factors/elements (not just ranking alternatives)"}</li>
            <li>{isId ? "✓ Ingin menemukan akar penggerak utama (Driver) vs faktor akibat (Dependent)" : "✓ Identifying root driving factors vs dependent outcomes"}</li>
            <li>{isId ? "✓ Cocok untuk studi kebijakan, hambatan implementasi, strategi kelembagaan, dan riset sistem" : "✓ Ideal for policy studies, implementation barriers, institutional strategy, and systems research"}</li>
          </ul>
        </div>
      ),
      setup: (
        <div className="space-y-4">
          <Header>{isId ? "Setup Kasus ISM-MICMAC" : "Setting Up an ISM-MICMAC Case"}</Header>
          <div className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <p><b>{isId ? "1. Daftar Elemen:" : "1. Element List:"}</b> {isId ? "Masukkan 3 hingga 40 faktor yang saling berkaitan dalam satu sistem." : "Define 3 to 40 interrelated factors within the system."}</p>
            <p><b>{isId ? "2. Relasi Kontekstual:" : "2. Contextual Relation:"}</b> {isId ? "Tulis kalimat relasi yang jelas, misalnya \"mempengaruhi\", \"mendorong\", atau \"memperburuk\"." : "Write a clear directional relation, e.g. \"influences\", \"drives\", or \"enables\"."}</p>
            <p><b>{isId ? "3. Pengumpulan Pakar:" : "3. Expert Input:"}</b> {isId ? "Undang pakar online, cetak kuesioner SSIM, atau isi langsung lewat mode Input Manual di Langkah 3." : "Invite experts online, print SSIM forms, or enter directly via Manual Entry in Step 3."}</p>
          </div>
        </div>
      ),
      interpret: (
        <div className="space-y-4">
          <Header>{isId ? "Interpretasi Hasil ISM & Kuadran MICMAC" : "Interpreting ISM Levels & MICMAC Quadrants"}</Header>
          <div className="text-[13px] text-ink-700 dark:text-ink-300 space-y-2">
            <p><b>{isId ? "Digraf Hierarki ISM:" : "ISM Hierarchy Digraph:"}</b> {isId ? "Level 1 (paling atas) adalah elemen paling dipengaruhi (tujuan/dampak), sedangkan level terbawah adalah akar penggerak strategis." : "Level 1 (top) contains the most dependent outcomes, while the bottom level holds the root strategic drivers."}</p>
            <p><b>{isId ? "4 Kuadran MICMAC:" : "4 MICMAC Quadrants:"}</b> {isId ? "Independent (Daya Dorong tinggi — prioritas intervensi), Linkage (tinggi keduanya — sensitif), Dependent (Ketergantungan tinggi — indikator hasil), dan Autonomous (lemah keduanya)." : "Independent (high driving power — top intervention priority), Linkage (high on both — unstable/sensitive), Dependent (high dependence — outcome indicators), and Autonomous (low on both)."}</p>
          </div>
        </div>
      ),
      example: (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-200 dark:border-emerald-800 rounded-lg p-4">
          <Header>{isId ? "Contoh Kasus: Faktor Kunci Adopsi Smart Farming" : "Example Case: Key Enablers of Smart Farming Adoption"}</Header>
          <p className="text-[12px] text-emerald-900/85 dark:text-emerald-100/85 leading-relaxed">
            {isId
              ? "Peneliti mendefinisikan 6 elemen (Kebijakan Subsidi, Konektivitas Internet, Pelatihan Petani, Harga Sensor IoT, Kepercayaan Petani, Produktivitas Lahan) dengan relasi \"mendorong\". Setelah 4 pakar mengisi SSIM, hasil MICMAC menempatkan Kebijakan Subsidi & Konektivitas Internet di kuadran Independent (Level terbawah ISM) sebagai fondasi intervensi kebijakan, sedangkan Produktivitas Lahan berada di Level 1 (Dependent)."
              : "A researcher defines 6 elements (Subsidy Policy, Internet Connectivity, Farmer Training, IoT Sensor Cost, Farmer Trust, Land Productivity) with relation \"drives\". After 4 experts complete the SSIM, MICMAC places Subsidy Policy & Internet Connectivity in the Independent quadrant (bottom ISM level) as root policy levers, while Land Productivity sits at Level 1 (Dependent)."}
          </p>
        </div>
      ),
    },
  };

  const sections = content[method] || content.AHP;

  return (
    <div className="space-y-6">
      <div>{sections.overview}</div>
      <div className="border-t border-ink-200 dark:border-ink-800 pt-6">{sections.setup}</div>
      <div className="border-t border-ink-200 dark:border-ink-800 pt-6">{sections.interpret}</div>
      <div className="border-t border-ink-200 dark:border-ink-800 pt-6">{sections.example}</div>
    </div>
  );
}

// Export
window.ExpertTutorials = ExpertTutorials;
window.CreatorTutorials = CreatorTutorials;
