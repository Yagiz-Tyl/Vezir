// Ayarlanabilir arama sayıları (yalnız AYAR=1 derlemesinde): her sayı bir UCI seçeneği olur, SPSA (tools/spsa) bunları oynatır.
// Normal derlemede bu dosya hiçbir şey yapmaz; sayılar derleme sabitidir. Liste: ad, en az, en çok, adım.
// Sayılar bütün arama parçacıklarında ortaktır ve yalnız arama dururken değişir.
#if !BUDA2
static int ay_FUT_BASE = FUT_BASE;
#undef FUT_BASE
#define FUT_BASE ay_FUT_BASE
#define AY_FUT_BASE(X) X(FUT_BASE, 0, 300, 15)
#else
#define AY_FUT_BASE(X)
#endif
#if !BUDA2
static int ay_FUT_MUL = FUT_MUL;
#undef FUT_MUL
#define FUT_MUL ay_FUT_MUL
#define AY_FUT_MUL(X) X(FUT_MUL, 30, 200, 8)
#else
#define AY_FUT_MUL(X)
#endif
#if !KES2
static int ay_RFP_MARGIN = RFP_MARGIN;
#undef RFP_MARGIN
#define RFP_MARGIN ay_RFP_MARGIN
#define AY_RFP_MARGIN(X) X(RFP_MARGIN, 30, 160, 8)
#else
#define AY_RFP_MARGIN(X)
#endif
#if !KES2
static int ay_RFP_MARGIN_IMP = RFP_MARGIN_IMP;
#undef RFP_MARGIN_IMP
#define RFP_MARGIN_IMP ay_RFP_MARGIN_IMP
#define AY_RFP_MARGIN_IMP(X) X(RFP_MARGIN_IMP, 20, 140, 8)
#else
#define AY_RFP_MARGIN_IMP(X)
#endif
#if !BUDA2
static int ay_SEE_Q = SEE_Q;
#undef SEE_Q
#define SEE_Q ay_SEE_Q
#define AY_SEE_Q(X) X(SEE_Q, 10, 140, 8)
#else
#define AY_SEE_Q(X)
#endif
#if !BUDA2
static int ay_SEE_C = SEE_C;
#undef SEE_C
#define SEE_C ay_SEE_C
#define AY_SEE_C(X) X(SEE_C, 5, 80, 4)
#else
#define AY_SEE_C(X)
#endif
#if !SE2
static int ay_SE_DBL = SE_DBL;
#undef SE_DBL
#define SE_DBL ay_SE_DBL
#define AY_SE_DBL(X) X(SE_DBL, 5, 80, 4)
#else
#define AY_SE_DBL(X)
#endif
#if 1
static int ay_LMR_HIST_DIV = LMR_HIST_DIV;
#undef LMR_HIST_DIV
#define LMR_HIST_DIV ay_LMR_HIST_DIV
#define AY_LMR_HIST_DIV(X) X(LMR_HIST_DIV, 2000, 14000, 500)
#else
#define AY_LMR_HIST_DIV(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_TABAN = L2_TABAN;
#undef L2_TABAN
#define L2_TABAN ay_L2_TABAN
#define AY_L2_TABAN(X) X(L2_TABAN, 0, 900, 60)
#else
#define AY_L2_TABAN(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_BOL = L2_BOL;
#undef L2_BOL
#define L2_BOL ay_L2_BOL
#define AY_L2_BOL(X) X(L2_BOL, 300, 800, 25)
#else
#define AY_L2_BOL(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_IYI = L2_IYI;
#undef L2_IYI
#define L2_IYI ay_L2_IYI
#define AY_L2_IYI(X) X(L2_IYI, 0, 1600, 80)
#else
#define AY_L2_IYI(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_KESME = L2_KESME;
#undef L2_KESME
#define L2_KESME ay_L2_KESME
#define AY_L2_KESME(X) X(L2_KESME, 400, 2600, 120)
#else
#define AY_L2_KESME(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_KESME_TT = L2_KESME_TT;
#undef L2_KESME_TT
#define L2_KESME_TT ay_L2_KESME_TT
#define AY_L2_KESME_TT(X) X(L2_KESME_TT, 0, 1600, 90)
#else
#define AY_L2_KESME_TT(X)
#endif
#if LMR2
static int ay_L2_TTALMA = L2_TTALMA;
#undef L2_TTALMA
#define L2_TTALMA ay_L2_TTALMA
#define AY_L2_TTALMA(X) X(L2_TTALMA, 0, 1600, 80)
#else
#define AY_L2_TTALMA(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_PV = L2_PV;
#undef L2_PV
#define L2_PV ay_L2_PV
#define AY_L2_PV(X) X(L2_PV, 0, 2200, 100)
#else
#define AY_L2_PV(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_IZ = L2_IZ;
#undef L2_IZ
#define L2_IZ ay_L2_IZ
#define AY_L2_IZ(X) X(L2_IZ, 0, 2000, 90)
#else
#define AY_L2_IZ(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_IZ_PUAN = L2_IZ_PUAN;
#undef L2_IZ_PUAN
#define L2_IZ_PUAN ay_L2_IZ_PUAN
#define AY_L2_IZ_PUAN(X) X(L2_IZ_PUAN, 0, 1400, 70)
#else
#define AY_L2_IZ_PUAN(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_IZ_DER = L2_IZ_DER;
#undef L2_IZ_DER
#define L2_IZ_DER ay_L2_IZ_DER
#define AY_L2_IZ_DER(X) X(L2_IZ_DER, 0, 1400, 70)
#else
#define AY_L2_IZ_DER(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_COCUK = L2_COCUK;
#undef L2_COCUK
#define L2_COCUK ay_L2_COCUK
#define AY_L2_COCUK(X) X(L2_COCUK, 0, 2000, 90)
#else
#define AY_L2_COCUK(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_SAH = L2_SAH;
#undef L2_SAH
#define L2_SAH ay_L2_SAH
#define AY_L2_SAH(X) X(L2_SAH, 0, 2000, 90)
#else
#define AY_L2_SAH(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_KATIL = L2_KATIL;
#undef L2_KATIL
#define L2_KATIL ay_L2_KATIL
#define AY_L2_KATIL(X) X(L2_KATIL, 0, 2000, 90)
#else
#define AY_L2_KATIL(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_ALMA = L2_ALMA;
#undef L2_ALMA
#define L2_ALMA ay_L2_ALMA
#define AY_L2_ALMA(X) X(L2_ALMA, 0, 2000, 90)
#else
#define AY_L2_ALMA(X)
#endif
#if LMR2 || BUDA2
static int ay_L2_DUZ = L2_DUZ;
#undef L2_DUZ
#define L2_DUZ ay_L2_DUZ
#define AY_L2_DUZ(X) X(L2_DUZ, 0, 50, 3)
#else
#define AY_L2_DUZ(X)
#endif
#if LMR2
static int ay_L2_DERIN = L2_DERIN;
#undef L2_DERIN
#define L2_DERIN ay_L2_DERIN
#define AY_L2_DERIN(X) X(L2_DERIN, 10, 120, 6)
#else
#define AY_L2_DERIN(X)
#endif
#if LMR2
static int ay_L2_SIG = L2_SIG;
#undef L2_SIG
#define L2_SIG ay_L2_SIG
#define AY_L2_SIG(X) X(L2_SIG, 0, 30, 2)
#else
#define AY_L2_SIG(X)
#endif
#if BUDA2
static int ay_B2_FUT = B2_FUT;
#undef B2_FUT
#define B2_FUT ay_B2_FUT
#define AY_B2_FUT(X) X(B2_FUT, 0, 250, 12)
#else
#define AY_B2_FUT(X)
#endif
#if BUDA2
static int ay_B2_FUT_M = B2_FUT_M;
#undef B2_FUT_M
#define B2_FUT_M ay_B2_FUT_M
#define AY_B2_FUT_M(X) X(B2_FUT_M, 40, 180, 8)
#else
#define AY_B2_FUT_M(X)
#endif
#if BUDA2
static int ay_B2_FUT_G = B2_FUT_G;
#undef B2_FUT_G
#define B2_FUT_G ay_B2_FUT_G
#define AY_B2_FUT_G(X) X(B2_FUT_G, 80, 500, 25)
#else
#define AY_B2_FUT_G(X)
#endif
#if BUDA2
static int ay_B2_GEC = B2_GEC;
#undef B2_GEC
#define B2_GEC ay_B2_GEC
#define AY_B2_GEC(X) X(B2_GEC, 1000, 8000, 350)
#else
#define AY_B2_GEC(X)
#endif
#if BUDA2
static int ay_B2_SEE_Q = B2_SEE_Q;
#undef B2_SEE_Q
#define B2_SEE_Q ay_B2_SEE_Q
#define AY_B2_SEE_Q(X) X(B2_SEE_Q, 8, 60, 3)
#else
#define AY_B2_SEE_Q(X)
#endif
#if BUDA2
static int ay_B2_SEE_C = B2_SEE_C;
#undef B2_SEE_C
#define B2_SEE_C ay_B2_SEE_C
#define AY_B2_SEE_C(X) X(B2_SEE_C, 30, 220, 10)
#else
#define AY_B2_SEE_C(X)
#endif
#if BUDA2
static int ay_B2_AFUT = B2_AFUT;
#undef B2_AFUT
#define B2_AFUT ay_B2_AFUT
#define AY_B2_AFUT(X) X(B2_AFUT, 50, 450, 22)
#else
#define AY_B2_AFUT(X)
#endif
#if BUDA2
static int ay_B2_AFUT_M = B2_AFUT_M;
#undef B2_AFUT_M
#define B2_AFUT_M ay_B2_AFUT_M
#define AY_B2_AFUT_M(X) X(B2_AFUT_M, 60, 350, 16)
#else
#define AY_B2_AFUT_M(X)
#endif
#if KES2
static int ay_K2_RAZ = K2_RAZ;
#undef K2_RAZ
#define K2_RAZ ay_K2_RAZ
#define AY_K2_RAZ(X) X(K2_RAZ, 100, 600, 28)
#else
#define AY_K2_RAZ(X)
#endif
#if KES2
static int ay_K2_RAZ_M = K2_RAZ_M;
#undef K2_RAZ_M
#define K2_RAZ_M ay_K2_RAZ_M
#define AY_K2_RAZ_M(X) X(K2_RAZ_M, 80, 450, 22)
#else
#define AY_K2_RAZ_M(X)
#endif
#if KES2
static int ay_K2_RFP = K2_RFP;
#undef K2_RFP
#define K2_RFP ay_K2_RFP
#define AY_K2_RFP(X) X(K2_RFP, 30, 160, 7)
#else
#define AY_K2_RFP(X)
#endif
#if KES2
static int ay_K2_RFP_IYI = K2_RFP_IYI;
#undef K2_RFP_IYI
#define K2_RFP_IYI ay_K2_RFP_IYI
#define AY_K2_RFP_IYI(X) X(K2_RFP_IYI, 15, 140, 7)
#else
#define AY_K2_RFP_IYI(X)
#endif
#if KES2
static int ay_K2_NMP = K2_NMP;
#undef K2_NMP
#define K2_NMP ay_K2_NMP
#define AY_K2_NMP(X) X(K2_NMP, 0, 300, 16)
#else
#define AY_K2_NMP(X)
#endif
#if KES2
static int ay_K2_NMP_M = K2_NMP_M;
#undef K2_NMP_M
#define K2_NMP_M ay_K2_NMP_M
#define AY_K2_NMP_M(X) X(K2_NMP_M, 0, 40, 3)
#else
#define AY_K2_NMP_M(X)
#endif
#if PROBCUT
static int ay_PC_PAY = PC_PAY;
#undef PC_PAY
#define PC_PAY ay_PC_PAY
#define AY_PC_PAY(X) X(PC_PAY, 80, 400, 18)
#else
#define AY_PC_PAY(X)
#endif
#if PROBCUT
static int ay_PC_IYI = PC_IYI;
#undef PC_IYI
#define PC_IYI ay_PC_IYI
#define AY_PC_IYI(X) X(PC_IYI, 0, 160, 9)
#else
#define AY_PC_IYI(X)
#endif
#if GERIBAK
static int ay_GB_PAY = GB_PAY;
#undef GB_PAY
#define GB_PAY ay_GB_PAY
#define AY_GB_PAY(X) X(GB_PAY, 50, 400, 20)
#else
#define AY_GB_PAY(X)
#endif
#if GEC2
static int ay_G2_BONUS = G2_BONUS;
#undef G2_BONUS
#define G2_BONUS ay_G2_BONUS
#define AY_G2_BONUS(X) X(G2_BONUS, 6, 40, 2)
#else
#define AY_G2_BONUS(X)
#endif
#if GEC2
static int ay_G2_BONUS_MAX = G2_BONUS_MAX;
#undef G2_BONUS_MAX
#define G2_BONUS_MAX ay_G2_BONUS_MAX
#define AY_G2_BONUS_MAX(X) X(G2_BONUS_MAX, 80, 500, 25)
#else
#define AY_G2_BONUS_MAX(X)
#endif
#if GEC2
static int ay_G2_ONCEKI = G2_ONCEKI;
#undef G2_ONCEKI
#define G2_ONCEKI ay_G2_ONCEKI
#define AY_G2_ONCEKI(X) X(G2_ONCEKI, 2, 30, 2)
#else
#define AY_G2_ONCEKI(X)
#endif
#if QS2
static int ay_Q2_FUT = Q2_FUT;
#undef Q2_FUT
#define Q2_FUT ay_Q2_FUT
#define AY_Q2_FUT(X) X(Q2_FUT, 40, 350, 18)
#else
#define AY_Q2_FUT(X)
#endif
#if QS2
static int ay_Q2_SEE = Q2_SEE;
#undef Q2_SEE
#define Q2_SEE ay_Q2_SEE
#define AY_Q2_SEE(X) X(Q2_SEE, -120, 80, 12)
#else
#define AY_Q2_SEE(X)
#endif
#if SIRA2
static int ay_S2_KATIL = S2_KATIL;
#undef S2_KATIL
#define S2_KATIL ay_S2_KATIL
#define AY_S2_KATIL(X) X(S2_KATIL, 0, 20000, 900)
#else
#define AY_S2_KATIL(X)
#endif
#if SIRA2
static int ay_S2_KACIS = S2_KACIS;
#undef S2_KACIS
#define S2_KACIS ay_S2_KACIS
#define AY_S2_KACIS(X) X(S2_KACIS, 200, 3000, 130)
#else
#define AY_S2_KACIS(X)
#endif
#if LMR3
static int ay_L3_ALFA = L3_ALFA;
#undef L3_ALFA
#define L3_ALFA ay_L3_ALFA
#define AY_L3_ALFA(X) X(L3_ALFA, 0, 3000, 130)
#else
#define AY_L3_ALFA(X)
#endif
#if LMR3
static int ay_L3_TTALT = L3_TTALT;
#undef L3_TTALT
#define L3_TTALT ay_L3_TTALT
#define AY_L3_TTALT(X) X(L3_TTALT, 0, 1600, 80)
#else
#define AY_L3_TTALT(X)
#endif
#if LMR3
static int ay_L3_FARK = L3_FARK;
#undef L3_FARK
#define L3_FARK ay_L3_FARK
#define AY_L3_FARK(X) X(L3_FARK, 0, 12, 1)
#else
#define AY_L3_FARK(X)
#endif
static int ay_S4_PIYON = S4_PIYON;
#undef S4_PIYON
#define S4_PIYON ay_S4_PIYON
#define AY_S4_PIYON(X) X(S4_PIYON, 0, 128, 8)
static int ay_S4_C1 = S4_C1;
#undef S4_C1
#define S4_C1 ay_S4_C1
#define AY_S4_C1(X) X(S4_C1, 0, 200, 10)
static int ay_S4_C2 = S4_C2;
#undef S4_C2
#define S4_C2 ay_S4_C2
#define AY_S4_C2(X) X(S4_C2, 0, 160, 8)
static int ay_S4_C4 = S4_C4;
#undef S4_C4
#define S4_C4 ay_S4_C4
#define AY_S4_C4(X) X(S4_C4, 0, 128, 8)
static int ay_S4_GIRIS = S4_GIRIS;
#undef S4_GIRIS
#define S4_GIRIS ay_S4_GIRIS
#define AY_S4_GIRIS(X) X(S4_GIRIS, 0, 30000, 1500)
static int ay_S4_HUCUM = S4_HUCUM;
#undef S4_HUCUM
#define S4_HUCUM ay_S4_HUCUM
#define AY_S4_HUCUM(X) X(S4_HUCUM, 0, 16000, 900)
static int ay_S4_DUVAR = S4_DUVAR;
#undef S4_DUVAR
#define S4_DUVAR ay_S4_DUVAR
#define AY_S4_DUVAR(X) X(S4_DUVAR, 0, 16000, 900)
static int ay_S4_SAH = S4_SAH;
#undef S4_SAH
#define S4_SAH ay_S4_SAH
#define AY_S4_SAH(X) X(S4_SAH, 0, 30000, 1500)
static int ay_G4_ANA = G4_ANA;
#undef G4_ANA
#define G4_ANA ay_G4_ANA
#define AY_G4_ANA(X) X(G4_ANA, 0, 160, 8)
static int ay_G4_C1 = G4_C1;
#undef G4_C1
#define G4_C1 ay_G4_C1
#define AY_G4_C1(X) X(G4_C1, 0, 160, 8)
static int ay_G4_C2 = G4_C2;
#undef G4_C2
#define G4_C2 ay_G4_C2
#define AY_G4_C2(X) X(G4_C2, 0, 128, 7)
static int ay_G4_C4 = G4_C4;
#undef G4_C4
#define G4_C4 ay_G4_C4
#define AY_G4_C4(X) X(G4_C4, 0, 96, 6)
static int ay_G4_PIYON = G4_PIYON;
#undef G4_PIYON
#define G4_PIYON ay_G4_PIYON
#define AY_G4_PIYON(X) X(G4_PIYON, 0, 128, 7)
static int ay_C4_PIYON = C4_PIYON;
#undef C4_PIYON
#define C4_PIYON ay_C4_PIYON
#define AY_C4_PIYON(X) X(C4_PIYON, 0, 1200, 60)
static int ay_C4_TAS = C4_TAS;
#undef C4_TAS
#define C4_TAS ay_C4_TAS
#define AY_C4_TAS(X) X(C4_TAS, 0, 1200, 60)
static int ay_C4_CONT = C4_CONT;
#undef C4_CONT
#define C4_CONT ay_C4_CONT
#define AY_C4_CONT(X) X(C4_CONT, 0, 1200, 60)
static int ay_C4_HIZ = C4_HIZ;
#undef C4_HIZ
#define C4_HIZ ay_C4_HIZ
#define AY_C4_HIZ(X) X(C4_HIZ, 4, 48, 2)
static int ay_SE4_PAY = SE4_PAY;
#undef SE4_PAY
#define SE4_PAY ay_SE4_PAY
#define AY_SE4_PAY(X) X(SE4_PAY, 8, 96, 5)
static int ay_SE4_IKI = SE4_IKI;
#undef SE4_IKI
#define SE4_IKI ay_SE4_IKI
#define AY_SE4_IKI(X) X(SE4_IKI, -20, 60, 5)
static int ay_SE4_UC = SE4_UC;
#undef SE4_UC
#define SE4_UC ay_SE4_UC
#define AY_SE4_UC(X) X(SE4_UC, 10, 200, 12)
static int ay_SE4_D = SE4_D;
#undef SE4_D
#define SE4_D ay_SE4_D
#define AY_SE4_D(X) X(SE4_D, 4, 12, 1)
static int ay_B4_GEC0 = B4_GEC0;
#undef B4_GEC0
#define B4_GEC0 ay_B4_GEC0
#define AY_B4_GEC0(X) X(B4_GEC0, 0, 12, 1)
static int ay_B4_GEC1 = B4_GEC1;
#undef B4_GEC1
#define B4_GEC1 ay_B4_GEC1
#define AY_B4_GEC1(X) X(B4_GEC1, 24, 160, 8)
static int ay_G4_CEZA = G4_CEZA;
#undef G4_CEZA
#define G4_CEZA ay_G4_CEZA
#define AY_G4_CEZA(X) X(G4_CEZA, 16, 160, 8)
static int ay_L4_ARTI = L4_ARTI;
#undef L4_ARTI
#define L4_ARTI ay_L4_ARTI
#define AY_L4_ARTI(X) X(L4_ARTI, 0, 300, 15)
static int ay_L4_EKSI = L4_EKSI;
#undef L4_EKSI
#define L4_EKSI ay_L4_EKSI
#define AY_L4_EKSI(X) X(L4_EKSI, 0, 300, 12)
static int ay_A4_ESIK = A4_ESIK;
#undef A4_ESIK
#define A4_ESIK ay_A4_ESIK
#define AY_A4_ESIK(X) X(A4_ESIK, -50, 300, 15)
static int ay_A4_KURBAN = A4_KURBAN;
#undef A4_KURBAN
#define A4_KURBAN ay_A4_KURBAN
#define AY_A4_KURBAN(X) X(A4_KURBAN, 0, 50, 2)
static int ay_K4_NMP_EK = K4_NMP_EK;
#undef K4_NMP_EK
#define K4_NMP_EK ay_K4_NMP_EK
#define AY_K4_NMP_EK(X) X(K4_NMP_EK, 60, 500, 20)
#define AYAR_LISTE(X) \
  AY_S2_KATIL(X) \
  AY_S2_KACIS(X) \
  AY_L3_ALFA(X) \
  AY_L3_TTALT(X) \
  AY_L3_FARK(X) \
  AY_FUT_BASE(X) \
  AY_FUT_MUL(X) \
  AY_RFP_MARGIN(X) \
  AY_RFP_MARGIN_IMP(X) \
  AY_SEE_Q(X) \
  AY_SEE_C(X) \
  AY_SE_DBL(X) \
  AY_LMR_HIST_DIV(X) \
  AY_L2_TABAN(X) \
  AY_L2_BOL(X) \
  AY_L2_IYI(X) \
  AY_L2_KESME(X) \
  AY_L2_KESME_TT(X) \
  AY_L2_TTALMA(X) \
  AY_L2_PV(X) \
  AY_L2_IZ(X) \
  AY_L2_IZ_PUAN(X) \
  AY_L2_IZ_DER(X) \
  AY_L2_COCUK(X) \
  AY_L2_SAH(X) \
  AY_L2_KATIL(X) \
  AY_L2_ALMA(X) \
  AY_L2_DUZ(X) \
  AY_L2_DERIN(X) \
  AY_L2_SIG(X) \
  AY_B2_FUT(X) \
  AY_B2_FUT_M(X) \
  AY_B2_FUT_G(X) \
  AY_B2_GEC(X) \
  AY_B2_SEE_Q(X) \
  AY_B2_SEE_C(X) \
  AY_B2_AFUT(X) \
  AY_B2_AFUT_M(X) \
  AY_K2_RAZ(X) \
  AY_K2_RAZ_M(X) \
  AY_K2_RFP(X) \
  AY_K2_RFP_IYI(X) \
  AY_K2_NMP(X) \
  AY_K2_NMP_M(X) \
  AY_PC_PAY(X) \
  AY_PC_IYI(X) \
  AY_GB_PAY(X) \
  AY_G2_BONUS(X) \
  AY_G2_BONUS_MAX(X) \
  AY_G2_ONCEKI(X) \
  AY_Q2_FUT(X) \
  AY_Q2_SEE(X) \
  AY_S4_PIYON(X) \
  AY_S4_C1(X) \
  AY_S4_C2(X) \
  AY_S4_C4(X) \
  AY_S4_GIRIS(X) \
  AY_S4_HUCUM(X) \
  AY_S4_DUVAR(X) \
  AY_S4_SAH(X) \
  AY_G4_ANA(X) \
  AY_G4_C1(X) \
  AY_G4_C2(X) \
  AY_G4_C4(X) \
  AY_G4_PIYON(X) \
  AY_C4_PIYON(X) \
  AY_C4_TAS(X) \
  AY_C4_CONT(X) \
  AY_C4_HIZ(X) \
  AY_SE4_PAY(X) \
  AY_SE4_IKI(X) \
  AY_SE4_UC(X) \
  AY_SE4_D(X) \
  AY_B4_GEC0(X) \
  AY_B4_GEC1(X) \
  AY_G4_CEZA(X) \
  AY_L4_ARTI(X) \
  AY_L4_EKSI(X) \
  AY_A4_ESIK(X) \
  AY_A4_KURBAN(X) \
  AY_K4_NMP_EK(X) \


typedef struct { const char *ad; int *deger; int az, cok, adim; } Ayar;
#define AYAR_SATIR(ad, az, cok, adim) { #ad, &ay_##ad, az, cok, adim },
static const Ayar AYARLAR[] = { AYAR_LISTE(AYAR_SATIR) { 0, 0, 0, 0, 0 } };
