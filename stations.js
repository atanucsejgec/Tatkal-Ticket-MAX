'use strict';

/*
 * The stations where most long-distance trains stop, as suggestions in the popup. Any other code can be typed.
 * One per line: code, name, and after commas the city or an older name to search by.
 * Checked in December 2026 against the open data of datameet/railways (CC0) and, for renamed stations, the web.
 */
globalThis.TatkalStations = (() => {
  const LIST = `
NDLS New Delhi
DLI Old Delhi
NZM Hazrat Nizamuddin, Delhi
ANVT Anand Vihar Terminal, Delhi
DEE Delhi Sarai Rohilla
DSA Delhi Shahdara
DEC Delhi Cantt
GZB Ghaziabad
FDB Faridabad
GGN Gurugram, Gurgaon
SNP Sonipat
PNP Panipat
KUN Karnal
KKDE Kurukshetra
UMB Ambala Cantt
UBC Ambala City
ROK Rohtak
JIND Jind
HSR Hisar
BNW Bhiwani
SSA Sirsa
RE Rewari
CDG Chandigarh
KLK Kalka
RPJ Rajpura
SIR Sirhind
PTA Patiala
LDH Ludhiana
PGW Phagwara
JRC Jalandhar Cantt
JUC Jalandhar City
BEAS Beas
ASR Amritsar
PTK Pathankot
PTKC Pathankot Cantt, Chakki Bank
BTI Bathinda, Bhatinda
FZR Firozpur Cantt
MSKT Kathua, Martyr Captain Sunil Kumar Choudhary
JAT Jammu Tawi
MCTM Udhampur, Martyr Captain Tushar Mahajan
SVDK SMVD Katra, Shri Mata Vaishno Devi
DDN Dehradun
HW Haridwar
YNRK Yog Nagari Rishikesh
RK Roorkee
KTW Kotdwar
RMR Ramnagar
HDW Haldwani
KGM Kathgodam
SRE Saharanpur
MOZ Muzaffarnagar
MTC Meerut City
MUT Meerut Cantt
HPU Hapur
MB Moradabad
RMU Rampur
BE Bareilly
SPN Shahjahanpur
HRI Hardoi
LKO Lucknow, Charbagh
LJN Lucknow Junction
BBK Barabanki
RBL Rae Bareli
ON Unnao
CNB Kanpur Central
CPA Kanpur Anwarganj
FTP Fatehpur
ETW Etawah
SKB Shikohabad
FBD Farrukhabad
TDL Tundla
ALJN Aligarh
MTJ Mathura
AGC Agra Cantt
AF Agra Fort
VGLJ Jhansi, Virangana Lakshmibai
LAR Lalitpur
ORAI Orai
BNDA Banda
CKTD Chitrakutdham, Karwi
MKP Manikpur
PRYJ Prayagraj, Allahabad
PCOI Prayagraj Chheoki, Allahabad
MZP Mirzapur
DDU Pt DD Upadhyaya, Mughalsarai, Deen Dayal
BSB Varanasi
BSBS Banaras, Varanasi, Manduadih
JNU Jaunpur
SHG Shahganj
AMH Azamgarh
MAU Mau
BUI Ballia
SLN Sultanpur
MBDP Pratapgarh, Maa Belha Devi Dham
AYC Ayodhya Cantt, Faizabad
AY Ayodhya Dham
ABP Akbarpur
GD Gonda
BST Basti
GKP Gorakhpur
DEOS Deoria Sadar
BTT Bhatni
PNBE Patna
RJPB Rajendra Nagar Terminal, Patna
PPTA Patliputra, Patna
PNC Patna Saheb
DNR Danapur
ARA Ara
BXR Buxar
GAYA Gaya
DOS Dehri On Sone
SSM Sasaram
BKP Bakhtiyarpur
MKA Mokama
KIUL Kiul
JMP Jamalpur
BGP Bhagalpur
SBG Sahibganj
BJU Barauni
BGS Begusarai
KGG Khagaria
SPJ Samastipur
DBG Darbhanga
MBI Madhubani
JYG Jaynagar
SMI Sitamarhi
MFP Muzaffarpur
HJP Hajipur
SEE Sonpur
CPR Chhapra
SV Siwan
BMKI Bapudham Motihari
BTH Bettiah
NKE Narkatiaganj
RXL Raxaul
SHC Saharsa
PRNA Purnia
KIR Katihar
KNE Kishanganj
RNC Ranchi
HTE Hatia
MURI Muri
BKSC Bokaro Steel City
DHN Dhanbad
GMO Gomoh
PNME Parasnath
KQR Koderma
JSME Jasidih
DGHR Deoghar
MDP Madhupur
TATA Tatanagar, Jamshedpur
CKP Chakradharpur
HWH Howrah, Kolkata
SDAH Sealdah, Kolkata
KOAA Kolkata
SHM Shalimar, Kolkata
SRC Santragachi, Kolkata
KGP Kharagpur
DGHA Digha
BWN Barddhaman, Burdwan
DGR Durgapur
ASN Asansol
PRR Purulia
BHP Bolpur Shantiniketan
RPH Rampurhat
NFK New Farakka
MLDT Malda Town
BOE Barsoi
NJP New Jalpaiguri, Siliguri
NCB New Cooch Behar
NOQ New Alipurduar
APDJ Alipurduar
HDB Haldibari
NBQ New Bongaigaon
RNY Rangiya
KYQ Kamakhya, Guwahati
GHY Guwahati
LMG Lumding
DMV Dimapur
MXN Mariani
NTSK New Tinsukia
DBRG Dibrugarh
SCL Silchar
AGTL Agartala
BLS Balasore
BHC Bhadrak
CTC Cuttack
BBS Bhubaneswar
KUR Khurda Road
PURI Puri
BAM Brahmapur, Berhampur
JSG Jharsuguda
SBP Sambalpur
ROU Rourkela
R Raipur
DURG Durg
BIA Bhilai
RJN Raj Nandgaon
BSP Bilaspur
CPH Champa
KRBA Korba
RIG Raigarh
ABKP Ambikapur
JDB Jagdalpur
BPL Bhopal
RKMP Rani Kamlapati, Bhopal, Habibganj
ET Itarsi
NDPM Narmadapuram, Hoshangabad
BHS Vidisha
BINA Bina
SGO Saugor, Sagar
GUNA Guna
GWL Gwalior
MRA Morena
JBP Jabalpur
NU Narsinghpur
PPI Pipariya
KTE Katni
MYR Maihar
STA Satna
REWA Rewa
SDL Shahdol
APR Anuppur
KURJ Khajuraho
CWA Chhindwara
INDB Indore
DWX Dewas
UJN Ujjain
NAD Nagda
RTM Ratlam
MDS Mandasor
NMH Neemuch
KNW Khandwa
BAU Burhanpur
KOTA Kota
SWM Sawai Madhopur
BTE Bharatpur
BKI Bandikui
AWR Alwar
JP Jaipur
FL Phulera
AII Ajmer
MJ Marwar
FA Falna
ABR Abu Road
JU Jodhpur
MTD Merta Road
NGO Nagaur
BKN Bikaner
SGNR Shri Ganganagar
HMH Hanumangarh
JSM Jaisalmer
BHL Bhilwara
COR Chittaurgarh
UDZ Udaipur City
ADI Ahmedabad
GNC Gandhinagar Capital
MSH Mahesana
PNU Palanpur
VG Viramgam
SUNR Surendranagar
RJT Rajkot
JAM Jamnagar
HAPA Hapa
DWK Dwarka
OKHA Okha
VRL Veraval
JND Junagadh
BVC Bhavnagar Terminus
GIMB Gandhidham
BHUJ Bhuj
ND Nadiad
ANND Anand
GDA Godhra
DHD Dahod
BRC Vadodara, Baroda
BH Bharuch
AKV Ankleshwar
ST Surat
NVS Navsari
BL Valsad
VAPI Vapi
MMCT Mumbai Central
BDTS Bandra Terminus, Mumbai
BVI Borivali, Mumbai
CSMT Mumbai CSMT, Chhatrapati Shivaji Maharaj Terminus
DR Dadar, Mumbai
LTT Lokmanya Tilak Terminus, Mumbai, Kurla
TNA Thane
KYN Kalyan
PNVL Panvel
BSR Vasai Road
LNL Lonavala
PUNE Pune
DD Daund
SUR Solapur
KWV Kurduvadi
STR Satara
SLI Sangli
MRJ Miraj
KOP Kolhapur
IGP Igatpuri
NK Nasik Road, Nashik
MMR Manmad
SNSI Sainagar Shirdi
KPG Kopargaon
ANG Ahilyanagar, Ahmednagar
CPSN Chhatrapati Sambhajinagar, Aurangabad
J Jalna
PBN Parbhani
NED Nanded
LUR Latur
JL Jalgaon
BSL Bhusaval
AK Akola
BD Badnera
AMI Amravati
WR Wardha
NGP Nagpur
G Gondia
BPQ Balharshah
RN Ratnagiri
KUDL Kudal
THVM Thivim
KRMI Karmali
MAO Madgaon, Goa
VSG Vasco Da Gama, Goa
SC Secunderabad
HYB Hyderabad Deccan, Nampally
KCG Kacheguda, Hyderabad
LPI Lingampalli, Hyderabad
CHZ Cherlapalli, Hyderabad
NZB Nizamabad
KZJ Kazipet
WL Warangal
KMT Khammam
BZA Vijayawada
GNT Guntur
TEL Tenali
EE Eluru
RJY Rajahmundry
SLO Samalkot
COA Kakinada Town
VSKP Visakhapatnam, Vizag
VZM Vizianagaram
CHE Srikakulam Road
PSA Palasa
OGL Ongole
NLR Nellore
GDR Gudur
RU Renigunta
TPTY Tirupati
HX Kadapa, Cuddapah
KRNT Kurnool City
ATP Anantapur
GTL Guntakal
DMM Dharmavaram
RC Raichur
WADI Wadi
KLBG Kalaburagi, Gulbarga
SBC KSR Bengaluru, Bangalore City
YPR Yesvantpur, Bengaluru, Bangalore
SMVB SMVT Bengaluru, Bangalore, Baiyappanahalli
BNC Bengaluru Cantt, Bangalore
KJM Krishnarajapuram, Bengaluru, Bangalore
BWT Bangarapet
TK Tumakuru, Tumkur
ASK Arsikere
DVG Davangere
SMET Shivamogga Town, Shimoga
MYS Mysuru, Mysore
UBL SSS Hubballi, Hubli
DWR Dharwad
BGM Belagavi, Belgaum
BAY Ballari, Bellary
HPT Hosapete, Hospet, Hampi
BJP Vijayapura, Bijapur
KAWR Karwar
UD Udupi
MAJN Mangaluru Junction, Mangalore
MAQ Mangaluru Central, Mangalore
MAS MGR Chennai Central
MS Chennai Egmore
TBM Tambaram, Chennai
PER Perambur, Chennai
AJJ Arakkonam
KPD Katpadi, Vellore
JTJ Jolarpettai
SA Salem
ED Erode
TUP Tiruppur
CBE Coimbatore
CGL Chengalpattu
VM Villupuram
PDY Puducherry, Pondicherry
VRI Vriddhachalam
MV Mayiladuthurai
KMU Kumbakonam
TJ Thanjavur
TPJ Tiruchchirappalli, Trichy
DG Dindigul
MDU Madurai
RMM Rameswaram
VPT Virudunagar
TEN Tirunelveli
TN Tuticorin, Thoothukudi
NCJ Nagercoil
CAPE Kanniyakumari
PGT Palakkad
SRR Shoranur
TCR Thrissur
AWY Aluva
ERN Ernakulam Town, Kochi
ERS Ernakulam Junction, Kochi
KTYM Kottayam
TRVL Tiruvalla
CNGR Chengannur
ALLP Alappuzha, Alleppey
KYJ Kayamkulam
QLN Kollam
TVC Thiruvananthapuram Central, Trivandrum
TVCN Thiruvananthapuram North, Kochuveli
TIR Tirur
CLT Kozhikode, Calicut
BDJ Vadakara
CAN Kannur
KGQ Kasaragod
`;

  const STATIONS = LIST.trim().split('\n').map((line) => {
    const [, code, name, also = ''] = line.match(/^([A-Z]+) ([^,]+)(?:, (.+))?$/);
    return { code, name, also, text: `${name} - ${code}` };
  });

  /** 'New Delhi - NDLS' from 'ndls' or 'new delhi'. Leaves the text alone when it fits no station, or several. */
  function completeStation(typed) {
    const text = typed.trim().replace(/\s+/g, ' ').toUpperCase();
    const only = (fits) => { const found = STATIONS.filter(fits); return found.length === 1 ? found[0].text : ''; };
    return only((s) => s.code === text)
      || only((s) => s.name.toUpperCase() === text)
      || only((s) => s.also.toUpperCase().split(', ').includes(text))
      || typed;
  }

  return { STATIONS, completeStation };
})();
