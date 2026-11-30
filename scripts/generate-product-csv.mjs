import { writeFileSync } from 'node:fs'

const GROUPS = {
  'Laptops': [
    'HP EliteBook 840 G6','HP EliteBook 840 G7','HP EliteBook 840 G8','HP EliteBook 840 G9','HP EliteBook 840 G10','HP EliteBook 840 G11',
    'HP EliteBook 850 G6','HP EliteBook 850 G7','HP EliteBook 850 G8','HP EliteBook 850 G9',
    'HP EliteBook 860 G10','HP EliteBook 860 G11',
    'HP EliteBook 830 G7','HP EliteBook 830 G8',
    'HP EliteBook x360 1030 G8','HP EliteBook x360 1040 G8',
    'HP ProBook 440 G7','HP ProBook 440 G8','HP ProBook 440 G9','HP ProBook 440 G10',
    'HP ProBook 450 G8','HP ProBook 450 G9','HP ProBook 450 G10','HP ProBook 450 G11',
    'HP ProBook 640 G8','HP ProBook 650 G8',
    'HP 250 G9','HP 250 G10','HP 255 G9','HP 255 G10',
    'HP Pavilion 15','HP Pavilion Plus 14','HP Envy x360 13','HP Envy x360 15',
    'HP Spectre x360 14','HP Spectre x360 16',
    'Dell Latitude 5410','Dell Latitude 5420','Dell Latitude 5430','Dell Latitude 5440','Dell Latitude 5450',
    'Dell Latitude 5510','Dell Latitude 5520','Dell Latitude 5530','Dell Latitude 5540',
    'Dell Latitude 7410','Dell Latitude 7420','Dell Latitude 7430','Dell Latitude 7440','Dell Latitude 7450',
    'Dell XPS 13','Dell XPS 15','Dell Inspiron 14','Dell Inspiron 15','Dell Vostro 3520','Dell Vostro 3530',
    'Lenovo ThinkPad T480','Lenovo ThinkPad T490',
    'Lenovo ThinkPad T14 Gen 1','Lenovo ThinkPad T14 Gen 2','Lenovo ThinkPad T14 Gen 3','Lenovo ThinkPad T14 Gen 4',
    'Lenovo ThinkPad T14s Gen 2','Lenovo ThinkPad T14s Gen 3',
    'Lenovo ThinkPad X1 Carbon Gen 8','Lenovo ThinkPad X1 Carbon Gen 9','Lenovo ThinkPad X1 Carbon Gen 10','Lenovo ThinkPad X1 Carbon Gen 11',
    'Lenovo ThinkPad X1 Yoga Gen 6',
    'Lenovo ThinkPad L14 Gen 2','Lenovo ThinkPad L14 Gen 3',
    'Lenovo ThinkPad E14 Gen 4','Lenovo ThinkPad E14 Gen 5',
    'Lenovo IdeaPad 1','Lenovo IdeaPad 3','Lenovo IdeaPad Slim 3','Lenovo IdeaPad Slim 5',
    'Lenovo Yoga 7','Lenovo Yoga 9i',
    'Apple MacBook Air M1','Apple MacBook Air M2','Apple MacBook Air M3','Apple MacBook Air M4',
    'Apple MacBook Pro M1','Apple MacBook Pro M2','Apple MacBook Pro M3','Apple MacBook Pro M4',
    'ASUS VivoBook 15','ASUS VivoBook 16','ASUS ZenBook 14','ASUS ZenBook 14 OLED',
    'Acer Aspire 3','Acer Aspire 5','Acer Swift Go 14','Acer TravelMate P2','Acer TravelMate P4',
  ],
  'Gaming Laptops': [
    'HP Victus 15','HP Victus 16','HP Omen 16',
    'Dell G15','Dell Alienware m16',
    'Lenovo LOQ 15','Lenovo Legion 5','Lenovo Legion 7',
    'ASUS TUF Gaming A15','ASUS TUF Gaming F15','ASUS ROG Strix G16','ASUS ROG Zephyrus G14',
    'Acer Nitro 5','Acer Nitro V 15','Acer Predator Helios Neo 16',
  ],
  'Workstations': [
    'HP ZBook Firefly 14','HP ZBook Power 15','HP ZBook Studio 16',
    'Dell Precision 3560','Dell Precision 3570','Dell Precision 3580','Dell Precision 3660',
    'Lenovo ThinkStation P3',
  ],
  'Desktops': [
    'HP ProDesk 400 G6','HP ProDesk 400 G7','HP ProDesk 600 G6',
    'HP EliteDesk 800 G6','HP EliteDesk 800 G8','HP EliteDesk 800 G9',
    'Dell OptiPlex 3080','Dell OptiPlex 3090','Dell OptiPlex 5000','Dell OptiPlex 7000',
    'Lenovo ThinkCentre M70','Lenovo ThinkCentre M80','Lenovo ThinkCentre M70q','Lenovo ThinkCentre M80q','Lenovo ThinkCentre M90q',
    'Intel NUC Mini PC','Beelink Mini PC',
  ],
  'Monitors': [
    'Dell P2422H Monitor','Dell P2425H Monitor','Dell P2722H Monitor','Dell UltraSharp U2723QE Monitor',
    'HP E24 G5 Monitor','HP E27 G5 Monitor','HP M24f Monitor',
    'Lenovo ThinkVision T24i Monitor','Lenovo ThinkVision T27h Monitor',
    'Samsung 24-inch Monitor','Samsung 27-inch Monitor',
    'LG 24-inch IPS Monitor','LG 27-inch IPS Monitor',
    'AOC 24G2 Gaming Monitor','Samsung Odyssey G5 Monitor','LG UltraGear Gaming Monitor',
    'Portable USB-C Monitor',
  ],
  'Printers': [
    'HP LaserJet Pro M15w','HP LaserJet Pro M404dn','HP LaserJet Pro MFP M428fdw','HP LaserJet MFP M141w',
    'HP Smart Tank 515','HP Smart Tank 520','HP Smart Tank 580','HP Smart Tank 670',
    'HP DeskJet 2720','HP DeskJet 4120',
    'Epson EcoTank L3250','Epson EcoTank L3210','Epson EcoTank L4260','Epson EcoTank L5290','Epson EcoTank L6270',
    'Canon PIXMA G3410','Canon PIXMA G3430','Canon PIXMA G3420',
    'Canon imageCLASS MF3010','Canon imageCLASS MF445dw',
    'Brother DCP-T420W','Brother DCP-T720DW','Brother HL-L2320D','Brother MFC-L2700DW',
    'Epson Perfection V39 Scanner','Canon CanoScan LiDE 300','HP ScanJet Pro 2600 f1',
    'Zebra ZD220 Barcode Printer','Zebra ZD230 Barcode Printer',
  ],
  'Storage Devices': [
    'Samsung 870 EVO SSD','Samsung 990 EVO SSD','Samsung 990 PRO SSD',
    'Kingston NV2 NVMe SSD','Kingston NV3 NVMe SSD','Kingston A400 SSD',
    'Crucial MX500 SSD','Crucial P3 NVMe SSD','Crucial P3 Plus NVMe SSD',
    'WD Blue SN580 SSD','WD Black SN850X SSD',
    'Seagate Barracuda Internal HDD','WD Blue Internal HDD',
    'Seagate Expansion External HDD','WD My Passport External HDD',
    'Samsung T7 Portable SSD','Samsung T9 Portable SSD','SanDisk Extreme Portable SSD',
    'Kingston DataTraveler USB Flash Drive','SanDisk Ultra USB Flash Drive','SanDisk Ultra Flair USB Flash Drive',
    'Kingston DDR4 Laptop RAM','Kingston DDR5 Laptop RAM','Crucial DDR4 Laptop RAM','Crucial DDR5 Laptop RAM',
    'Kingston DDR4 Desktop RAM','Kingston DDR5 Desktop RAM',
    'Corsair Vengeance DDR4 RAM','Corsair Vengeance DDR5 RAM',
    'Seagate IronWolf NAS Hard Drive',
  ],
  'Computer Accessories': [
    'Logitech K120 Keyboard','Logitech K380 Keyboard','Logitech K400 Plus Keyboard','Logitech MK270 Wireless Combo','Logitech MK345 Wireless Combo',
    'Logitech MX Keys S Keyboard','Logitech G213 Gaming Keyboard','Logitech G413 Gaming Keyboard','Logitech G Pro X Gaming Keyboard',
    'HP Wired Keyboard 125','Dell KB216 Keyboard','Dell KM3322W Keyboard Mouse Combo',
    'Logitech M170 Wireless Mouse','Logitech M185 Wireless Mouse','Logitech M190 Wireless Mouse','Logitech M331 Silent Mouse',
    'Logitech M720 Triathlon Mouse','Logitech MX Master 3S Mouse','Logitech G102 Gaming Mouse','Logitech G502 HERO Gaming Mouse',
    'HP 200 Wireless Mouse','Dell MS116 Mouse','Microsoft Bluetooth Mouse',
    'Gaming Mouse Pad','Extended RGB Gaming Mouse Pad',
    'HP Laptop Charger 45W','HP Laptop Charger 65W','HP Laptop Charger 90W',
    'Dell Laptop Charger 65W','Dell Laptop Charger 90W',
    'Lenovo ThinkPad 65W USB-C Charger','Lenovo 90W Laptop Charger',
    'Apple 67W USB-C Power Adapter','Apple 96W USB-C Power Adapter',
    'Universal Laptop Charger','USB-C 65W GaN Charger','USB-C 100W GaN Charger',
    'Anker 20W USB-C Charger','Anker 65W Charger','UGREEN 65W USB-C Charger','UGREEN 100W USB-C Charger',
    'Laptop Cooling Pad','Adjustable Laptop Stand','Aluminium Laptop Stand','Foldable Laptop Stand',
    'Laptop Backpack','Laptop Sleeve 13-inch','Laptop Sleeve 14-inch','Laptop Sleeve 15.6-inch',
    'USB-C Hub 5-in-1','USB-C Hub 7-in-1','USB-C Hub 10-in-1','UGREEN USB-C Hub','Anker USB-C Hub',
    'Dell WD19 Docking Station','Dell WD22TB4 Docking Station','Lenovo ThinkPad USB-C Dock','HP USB-C Dock G5',
    'HDMI Cable','DisplayPort Cable','USB-C to HDMI Adapter','USB-C to Ethernet Adapter','USB-A to USB-C Adapter',
    'USB Extension Cable','Ethernet Cable Cat6','HDMI Splitter','SD Card Reader','USB Card Reader',
    'External DVD Drive','USB DVD Writer',
  ],
  'Networking Equipment': [
    'TP-Link Archer C6 Router','TP-Link Archer C64 Router','TP-Link Archer AX10 Router','TP-Link Archer AX23 Router','TP-Link Archer AX55 Router',
    'TP-Link Deco M4 Mesh Wi-Fi System','TP-Link Deco X20 Mesh Wi-Fi System',
    'TP-Link TL-SG1005D Network Switch','TP-Link TL-SG1008D Network Switch','TP-Link TL-SG1016D Network Switch',
    'TP-Link TL-WA850RE Wi-Fi Extender','TP-Link EAP225 Access Point',
    'Ubiquiti UniFi U6+ Access Point','Ubiquiti UniFi UAP-AC-Lite Access Point','Ubiquiti UniFi Switch 8',
    'MikroTik hAP ac2 Router','MikroTik hEX Router','MikroTik RB4011 Router',
    'D-Link Wi-Fi Router','D-Link Network Switch',
    '4G LTE Wi-Fi Router','5G Wi-Fi Router','USB Wi-Fi Adapter','USB Bluetooth Adapter','Cat6 Patch Panel',
  ],
  'Audio': [
    'JBL Go 4 Bluetooth Speaker','JBL Flip 6 Bluetooth Speaker','JBL Charge 5 Bluetooth Speaker','JBL Clip 5 Bluetooth Speaker','JBL PartyBox Encore',
    'Logitech Z313 Speakers','Logitech Z407 Speakers','Logitech Z623 Speakers',
    'Logitech H390 USB Headset','Logitech H340 USB Headset',
    'Logitech C270 Webcam','Logitech C920 HD Pro Webcam','Logitech Brio 4K Webcam',
    'JBL Tune 510BT Headphones','JBL Tune 520BT Headphones','Sony WH-CH520 Headphones','Sony WH-1000XM5 Headphones',
    'Anker Soundcore Q20i Headphones','HyperX Cloud II Gaming Headset','Logitech G435 Gaming Headset','Razer BlackShark V2 Headset',
    'Blue Yeti USB Microphone','FIFINE USB Microphone','Maono USB Microphone',
    'JBL Cinema Soundbar','Samsung HW-B550 Soundbar',
  ],
  'Gaming': [
    'Sony PlayStation 5 Slim Console','Microsoft Xbox Series S Console','Nintendo Switch OLED',
    'Sony DualSense Wireless Controller','Xbox Wireless Controller','Logitech F310 Gamepad','Logitech G29 Racing Wheel',
    'PlayStation 5 DualSense Charging Station',
    'Gaming Desk','Gaming Chair','Gaming Headset Stand','Gaming Monitor Arm','RGB LED Gaming Strip',
  ],
  'Power': [
    'APC Back-UPS 650VA','APC Back-UPS 850VA','APC Back-UPS 1200VA','APC Easy UPS 1600VA',
    'Eaton 5E 850VA UPS','Eaton 5E 1200VA UPS','CyberPower 1000VA UPS',
    'Power Surge Protector','Universal Power Extension','Belkin Surge Protector','Power Extension Cable',
    'Portable Power Station','Solar Power Bank','Anker Power Bank','UGREEN Power Bank',
  ],
  'Projectors': [
    'Epson CO-W01 Projector','Epson EB-E01 Projector','Epson EB-X06 Projector','Epson CO-FH02 Projector',
    'BenQ MS560 Projector','BenQ TH575 Projector',
    'ViewSonic PA503W Projector','ViewSonic PA503X Projector',
    'Projector Screen 100-inch','Projector Ceiling Mount','Presentation Clicker','Logitech R400 Presenter',
  ],
  'Tablets & Smartphones': [
    'Samsung Galaxy Tab A9','Samsung Galaxy Tab S9 FE','Samsung Galaxy Tab S10',
    'Apple iPad 10th Generation','Apple iPad Air','Apple iPad Pro',
    'Samsung Galaxy A15','Samsung Galaxy A25','Samsung Galaxy A35','Samsung Galaxy A55',
    'Samsung Galaxy S24','Samsung Galaxy S25',
    'Xiaomi Redmi Note 13','Xiaomi Redmi Note 14','Xiaomi Redmi Pad SE',
    'Infinix Note 40','Tecno Camon 30','Tecno Spark 30',
    'Anker USB-C Cable','UGREEN USB-C Cable','Apple USB-C Cable',
    'Samsung 25W USB-C Charger','Anker MagGo Wireless Charger','Wireless Charging Pad',
    'Phone Screen Protector','Universal Phone Case','Tablet Protective Case',
  ],
  'Security & Smart Home': [
    'Logitech C920 Webcam','Logitech Brio 4K Webcam',
    'TP-Link Tapo C200 Security Camera','TP-Link Tapo C210 Security Camera','TP-Link Tapo C320WS Security Camera',
    'Hikvision 2MP CCTV Camera','Hikvision 4MP CCTV Camera','Dahua CCTV Camera',
    'Hikvision 8-Channel DVR','Hikvision 8-Channel NVR','CCTV Surveillance Hard Drive',
    'Smart Doorbell','Smart Plug','Xiaomi Smart Band','Samsung Galaxy Watch','Apple Watch SE','Amazfit Smart Watch','Xiaomi Mi Smart Scale',
  ],
  'Cameras': [
    'Canon EOS 2000D Camera','Canon EOS R50 Camera','Sony Alpha a6400 Camera','Sony ZV-E10 Camera','Nikon D3500 Camera',
    'SanDisk SD Memory Card','Samsung PRO Plus microSD Card',
    'Camera Tripod','Ring Light','LED Video Light','Camera Backpack','Camera Lens Cleaning Kit',
  ],
  'Servers & Components': [
    'Synology DS223 NAS','Synology DS224+ NAS','QNAP TS-233 NAS',
    'HP ProLiant MicroServer','Dell PowerEdge T150 Server','Dell PowerEdge R250 Server','Lenovo ThinkSystem ST50 Server',
    'Intel Core i5 Processor','Intel Core i7 Processor','Intel Core i9 Processor',
    'AMD Ryzen 5 Processor','AMD Ryzen 7 Processor','AMD Ryzen 9 Processor',
    'NVIDIA GeForce RTX 3050 Graphics Card','NVIDIA GeForce RTX 4060 Graphics Card','NVIDIA GeForce RTX 4070 Graphics Card',
    'MSI GeForce RTX 4060 Graphics Card','Gigabyte GeForce RTX 4070 Graphics Card','ASUS Dual GeForce RTX 4060 Graphics Card',
    'MSI B550 Motherboard','ASUS PRIME B760 Motherboard','Gigabyte B650 Motherboard',
    'Corsair 650W Power Supply','Cooler Master 750W Power Supply',
    'DeepCool CPU Air Cooler','NZXT Kraken Liquid CPU Cooler',
  ],
  'Software & Spare Parts': [
    'Microsoft Office Home 2024','Microsoft 365 Personal','Microsoft 365 Family',
    'Microsoft Windows 11 Home','Microsoft Windows 11 Pro','Antivirus Software License',
    'Laptop Replacement Battery','Laptop Replacement Keyboard','Laptop Replacement Screen',
    'Laptop Hinges','Laptop Fan Replacement','Laptop SSD Upgrade','Laptop RAM Upgrade',
    'Laptop Cleaning Kit','Thermal Paste','Compressed Air Duster',
  ],
}

const BRANDS = ['HP','Dell','Lenovo','Apple','ASUS','Acer','Samsung','LG','AOC','Epson','Canon','Brother','Zebra','Kingston','Crucial','WD','Seagate','SanDisk','Corsair','Logitech','Microsoft','Anker','UGREEN','JBL','Sony','HyperX','Razer','Blue','FIFINE','Maono','APC','Eaton','CyberPower','Belkin','TP-Link','Ubiquiti','MikroTik','D-Link','Intel','AMD','NVIDIA','MSI','Gigabyte','Cooler Master','DeepCool','NZXT','Synology','QNAP','Beelink','Nintendo']

const PRICE = {
  'Laptops': 45000, 'Gaming Laptops': 90000, 'Workstations': 80000, 'Desktops': 55000,
  'Monitors': 18000, 'Printers': 12000, 'Storage Devices': 8000, 'Computer Accessories': 2500,
  'Networking Equipment': 4500, 'Audio': 6000, 'Gaming': 15000, 'Power': 3500,
  'Projectors': 45000, 'Tablets & Smartphones': 25000, 'Security & Smart Home': 4000,
  'Cameras': 35000, 'Servers & Components': 30000, 'Software & Spare Parts': 8000,
}

function splitBrand(title) {
  for (const b of BRANDS) {
    if (title.toLowerCase().startsWith(b.toLowerCase() + ' ')) {
      return { brand: b, model: title.slice(b.length + 1).trim() }
    }
  }
  return { brand: '', model: title }
}

const esc = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

const header = ['title','brand','model','category','price','currency','competitor_price','condition','warranty','description']
const lines = [header.join(',')]
let count = 0
for (const [category, items] of Object.entries(GROUPS)) {
  for (const title of items) {
    const { brand, model } = splitBrand(title)
    const description = `${title} - genuine, brand-new product with manufacturer warranty. Available now at OREMITECH, Nairobi.`
    lines.push([
      title, brand, model, category, PRICE[category], 'KES', '', 'New', '1 Year', description,
    ].map(esc).join(','))
    count++
  }
}

writeFileSync('product-import-list.csv', lines.join('\n') + '\n', 'utf8')
console.log(`Wrote product-import-list.csv with ${count} products across ${Object.keys(GROUPS).length} categories.`)