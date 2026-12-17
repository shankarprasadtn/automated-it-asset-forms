/* JavaScript for IT Asset Agreement Automator */

// App State
let appState = {
  template: '',
  placeholders: [],
  headers: [],
  rows: [],
  mapping: {}, // placeholder -> column header
  currentPreviewIndex: 0,
  assetType: 'laptop',
  laptopTemplate: '',
  desktopTemplate: '',
  macbookTemplate: ''
};

// Supported Laptop Makes & Models for Dropdown Selection
const LAPTOP_MAKES_AND_MODELS = {
  Lenovo: [
    'ThinkPad T14 Gen6 R7_PRO_ 32G 1T 11D',
    'ThinkPad T14 Gen4 R7_PRO_ 32G 1T 11D',
    'ThinkPad T14 Gen5 R7_PRO 32G 1T 11P',
    'ThinkPad T14 Gen3 R7_PRO 32G 512G 11D'
  ],
  Dell: [
    'Dell Pro 14 XCTO Base Laptop'
  ]
};

// Default Agreement Template (Markdown)
// Frozen Headers for data parsing support when user pastes data without header row
const FROZEN_HEADERS = [
  "S.NO", "Laptop Model", "Serial Number", "PC Name", "User Name",
  "AD ID", "Employee ID", "Dept", "Manager", "Directors",
  "H/O Date", "Headset", "Docking", "Mouse", "Power Adapter",
  "Replacement Laptop Model", "Replacement Serial Number",
  "Returned Laptop Model", "Returned Laptop Serial Number",
  "Desktop Model", "Cubicle Number", "Keyboard"
];

function getFrozenHeaders() {
  if (appState.assetType === 'desktop') {
    return [
      "S.NO", "Laptop Model", "Serial Number", "PC Name", "User Name",
      "AD ID", "Employee ID", "Dept", "Manager", "DESK NO",
      "H/O Date", "Headset", "Docking", "Mouse", "Keyboard",
      "Deskphone", "Monitor for WFH", "Remarks", "Date of exit"
    ];
  } else if (appState.assetType === 'macbook') {
    return [
      "S.NO", "MacBook Model", "Serial Number", "PC Name", "User Name",
      "AD ID", "Employee ID", "Dept", "Manager", "Directors",
      "H/O Date", "Headset", "Mouse", "Keyboard"
    ];
  } else {
    return [
      "S.NO", "Laptop Model", "Serial Number", "PC Name", "User Name",
      "AD ID", "Employee ID", "Dept", "Manager", "Directors",
      "H/O Date", "Headset", "Docking", "Mouse", "Power Adapter",
      "Replacement Laptop Model", "Replacement Serial Number",
      "Returned Laptop Model", "Returned Laptop Serial Number",
      "Desktop Model", "Cubicle Number", "Keyboard"
    ];
  }
}

// Default Agreement Template (Markdown)
// Alias configurations for collected (replacement) and returned laptop fields to support arbitrary user Excel headers
const ALIASES_COLLECTED_MODEL = ['replacementlaptopmodel', 'collectedlaptopmodel', 'collectedbyusermodel', 'collectedlaptopdesc', 'replacementmodel', 'replacelaptopmodel'];
const ALIASES_COLLECTED_SERIAL = ['replacementserialnumber', 'collectedlaptopserialnumber', 'collectedbyuserserialnumber', 'collectedserial', 'collectedbyserial', 'replacementserial', 'replacelaptopserial', 'collectedlaptopserialno', 'collectedbyuser', 'collectedlaptop', 'replacementlaptop', 'replacement'];
const ALIASES_RETURNED_MODEL = ['returnedlaptopmodel', 'returnedtotsgmodel', 'returnedmodel', 'returnedlaptopdesc'];
const ALIASES_RETURNED_SERIAL = ['returnedlaptopserialnumber', 'returnedtotsgserialnumber', 'returnedtotsgserial', 'returnedlaptopserial', 'returnedserial', 'returnedtotsgserialno', 'returnedlaptopserialno', 'returnedlaptop', 'returnedtotsg'];

function resolveSpecialMappings() {
  const headers = appState.headers;
  
  const collectedCandidates = [];
  const returnedCandidates = [];
  
  headers.forEach(h => {
    const normH = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
    
    const isCollected = normH.includes('collected') || normH.includes('replacement');
    const isReturned = normH.includes('returned') || normH.includes('received') || normH.includes('tsg');
    
    if (isCollected) {
      collectedCandidates.push(h);
    } else if (isReturned) {
      returnedCandidates.push(h);
    }
  });
  
  const hasSerialKeyword = (h) => {
    const normH = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
    return normH.includes('serial') || normH.includes('number') || normH.includes('no') || normH.includes('sn') || normH.includes('s/n') || normH.includes('sno') || normH.includes('slno') || normH.includes('serialno');
  };
  
  const hasModelKeyword = (h) => {
    const normH = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
    return normH.includes('model') || normH.includes('desc') || normH.includes('name') || normH.includes('type') || normH.includes('info');
  };
  
  let collectedModelHeader = '';
  let collectedSerialHeader = '';
  
  if (collectedCandidates.length === 1) {
    collectedSerialHeader = collectedCandidates[0];
  } else if (collectedCandidates.length >= 2) {
    const serials = collectedCandidates.filter(h => hasSerialKeyword(h));
    const models = collectedCandidates.filter(h => hasModelKeyword(h));
    
    if (serials.length === 1) {
      collectedSerialHeader = serials[0];
      const nonSerials = collectedCandidates.filter(h => h !== collectedSerialHeader);
      collectedModelHeader = nonSerials.find(h => hasModelKeyword(h)) || nonSerials[0];
    } else if (models.length === 1) {
      collectedModelHeader = models[0];
      const nonModels = collectedCandidates.filter(h => h !== collectedModelHeader);
      collectedSerialHeader = nonModels.find(h => hasSerialKeyword(h)) || nonModels[0];
    } else {
      const exactSerial = collectedCandidates.find(h => ALIASES_COLLECTED_SERIAL.includes(h.replace(/[\s_\-\/\\()]/g, '').toLowerCase()));
      const exactModel = collectedCandidates.find(h => ALIASES_COLLECTED_MODEL.includes(h.replace(/[\s_\-\/\\()]/g, '').toLowerCase()));
      
      if (exactSerial) collectedSerialHeader = exactSerial;
      if (exactModel) collectedModelHeader = exactModel;
      
      if (!collectedSerialHeader && !collectedModelHeader) {
        collectedSerialHeader = collectedCandidates[1];
        collectedModelHeader = collectedCandidates[0];
      } else if (!collectedSerialHeader) {
        collectedSerialHeader = collectedCandidates.find(h => h !== collectedModelHeader);
      } else if (!collectedModelHeader) {
        collectedModelHeader = collectedCandidates.find(h => h !== collectedSerialHeader);
      }
    }
  }
  
  let returnedModelHeader = '';
  let returnedSerialHeader = '';
  
  if (returnedCandidates.length === 1) {
    returnedSerialHeader = returnedCandidates[0];
  } else if (returnedCandidates.length >= 2) {
    const serials = returnedCandidates.filter(h => hasSerialKeyword(h));
    const models = returnedCandidates.filter(h => hasModelKeyword(h));
    
    if (serials.length === 1) {
      returnedSerialHeader = serials[0];
      const nonSerials = returnedCandidates.filter(h => h !== returnedSerialHeader);
      returnedModelHeader = nonSerials.find(h => hasModelKeyword(h)) || nonSerials[0];
    } else if (models.length === 1) {
      returnedModelHeader = models[0];
      const nonModels = returnedCandidates.filter(h => h !== returnedModelHeader);
      returnedSerialHeader = nonModels.find(h => hasSerialKeyword(h)) || nonModels[0];
    } else {
      const exactSerial = returnedCandidates.find(h => ALIASES_RETURNED_SERIAL.includes(h.replace(/[\s_\-\/\\()]/g, '').toLowerCase()));
      const exactModel = returnedCandidates.find(h => ALIASES_RETURNED_MODEL.includes(h.replace(/[\s_\-\/\\()]/g, '').toLowerCase()));
      
      if (exactSerial) returnedSerialHeader = exactSerial;
      if (exactModel) returnedModelHeader = exactModel;
      
      if (!returnedSerialHeader && !returnedModelHeader) {
        returnedSerialHeader = returnedCandidates[1];
        returnedModelHeader = returnedCandidates[0];
      } else if (!returnedSerialHeader) {
        returnedSerialHeader = returnedCandidates.find(h => h !== returnedModelHeader);
      } else if (!returnedModelHeader) {
        returnedModelHeader = returnedCandidates.find(h => h !== returnedSerialHeader);
      }
    }
  }
  
  return {
    collectedModelHeader,
    collectedSerialHeader,
    returnedModelHeader,
    returnedSerialHeader
  };
}

function findHeaderWithAliases(possibleAliases, fallback, type) {
  if (appState.headers.length > 0) {
    const special = resolveSpecialMappings();
    if (type === 'collected_model' && special.collectedModelHeader) {
      return special.collectedModelHeader;
    }
    if (type === 'collected_serial' && special.collectedSerialHeader) {
      return special.collectedSerialHeader;
    }
    if (type === 'returned_model' && special.returnedModelHeader) {
      return special.returnedModelHeader;
    }
    if (type === 'returned_serial' && special.returnedSerialHeader) {
      return special.returnedSerialHeader;
    }
  }

  for (let alias of possibleAliases) {
    const matched = appState.headers.find(h => h.replace(/[\s_\-\/\\()]/g, '').toLowerCase() === alias);
    if (matched) return matched;
  }
  
  for (let alias of possibleAliases) {
    const matched = appState.headers.find(h => h.replace(/[\s_\-\/\\()]/g, '').toLowerCase().includes(alias));
    if (matched) return matched;
  }
  
  return fallback;
}

// Default Agreement Template (Markdown)
const DEFAULT_TEMPLATE = `<div style="text-align: center; margin-bottom: 1.25rem;">
  <img src="ups_logo.svg" alt="UPS Logo" style="height: 58px; width: auto; margin-bottom: 0.25rem; display: block; margin-left: auto; margin-right: auto;">
  <h2 style="margin: 0; font-size: 1.15rem; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; color: #111;">RECEIPT FOR COMPANY PROPERTY</h2>
  <h3 style="margin: 0; font-size: 0.82rem; font-weight: 600; font-style: italic; color: #555;">[Technology Support Group, Region]</h3>
</div>

<table style="width: 100%; border: none; margin-bottom: 1rem; font-size: 0.82rem; border-collapse: collapse;">
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>Employee Name:</strong> {{User_Name}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;"><strong>Employee ID:</strong> {{Employee_ID}}</td>
  </tr>
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>AD ID:</strong> {{AD_ID}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;"><strong>Department:</strong> {{Dept}}</td>
  </tr>
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>Manager:</strong> {{Manager}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;">&nbsp;</td>
  </tr>
</table>

<p style="font-size: 0.82rem; line-height: 1.55; color: #111; margin-bottom: 1rem;">
  I have read and understood and will fully comply with the UPS policies on Information Use and Security Compliance (IUSC) and the <em><strong>Guidelines of Usage</strong></em> set out below, and I hereby acknowledge receipt of the company property and its related accessories as outlined in the attached Inventory list (the "Property").
</p>

<div style="margin-top: 1.25rem; margin-bottom: 1.25rem; display: flex; justify-content: space-between; font-size: 0.78rem; color: #000; line-height: 1.4;">
  <div style="width: 45%;">
    <p>_____________________________________</p>
    <p><strong>On Behalf of United Parcel Service Pvt Ltd</strong></p>
    <p style="margin-top: 0.35rem;">Date: {{H_O_Date}}</p>
  </div>
  <div style="width: 45%;">
    <p>_____________________________________</p>
    <p><strong>Employee Signature</strong></p>
    <p style="margin-top: 0.35rem;">Date: {{H_O_Date}}</p>
  </div>
</div>

<hr style="border: none; border-top: 1px dashed #bbb; margin: 1rem 0;">

<h3 style="font-size: 0.95rem; font-weight: 700; border-bottom: 1px solid #333; padding-bottom: 2px; margin-bottom: 0.85rem; text-transform: uppercase;">Guidelines of Usage</h3>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.6rem 0 0.3rem 0; color: #222;">General Use & Maintenance</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>a)</strong> I agree to maintain the Property in good working condition and to return it in similar condition upon the termination of my employment with company or as and when requested by my supervisor. In addition, if I no longer have a business need, or the Company deems that I no longer need any of the item(s), I will report this information to my supervisor.
  </li>
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>b)</strong> I agree to use the equipment for its intended business purpose only, unless prior approval is granted otherwise.
  </li>
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>c)</strong> Storage, installation/loading of illegal and/or unapproved hardware or software is strictly prohibited. I will be liable for any disciplinary actions and other recourse as the law provides.
  </li>
</ul>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.6rem 0 0.3rem 0; color: #222;">Loss / Damage</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>d)</strong> I understand that the risk of loss or damage of this asset remains with me to the extent permitted by local law, with the exception of events of <em>force majeure</em>¹, or if I am able to provide reasonable proof to the Company that I have exercised reasonable efforts to avoid such loss or damage.
  </li>
</ul>

<p style="font-size: 0.78rem; line-height: 1.45; color: #111; margin-bottom: 1rem;">
  I will ensure that the Company is notified immediately, or within 24 hours, if any of the item(s) are damaged, destroyed or lost. I understand that I am obligated to submit a report detailing the circumstances pertaining to the loss/damage of the Property, inclusive of a police report where the loss/damage occurred outside company premises (unless the damage is not attributable to my own negligence, misconduct or negligent omission in which case a police report may not be required).
</p>

<div style="margin-top: 0.75rem; font-size: 0.62rem; color: #666; border-top: 1px solid #ddd; padding-top: 0.35rem; line-height: 1.3;">
  ¹ 'Events of "force majeure" include but are not limited to : reasons of acts of God, riots, wars, accidents of transportation, any event outside my control and/or other similar causes ordinarily referred to as force majeure events.
</div>

<div class="page-break"></div>

<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-top: 0.65rem; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>e)</strong> In the event that the Property is damaged through by any reason attributable to me including without limitation by reason of my negligence, misconduct or negligent omission, the repair cost shall be borne by me to the extent permitted by local law.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>f)</strong> If the Property, or any part(s) of it is lost by reason attributable to me, including without limitation by reason of my negligence, misconduct or negligent omission, regardless of whether the loss occurred inside or outside company premises, I shall be responsible to replace the Property with equipment of a similar make and value.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>g)</strong> I understand and acknowledge that the course of action to be taken in Guidelines (f) and/or (g) will be determined by UPS and will depend on the findings of the conducted investigation.
  </li>
</ul>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.75rem 0 0.25rem 0; color: #222; text-transform: uppercase; border-bottom: 1px solid #eee; padding-bottom: 1px;">Security</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>h)</strong> It is my responsibility to ensure that my system is virus free and constantly updated with the latest virus scan. All external files/email are to be scanned before use.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>i)</strong> I understand and acknowledge that the company has the legal right and authority to conduct unannounced inspection of all hardware and software. I understand that I must produce the Property upon demand and without delay in the event of such a request by the company.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>j)</strong> Lending of this Property or parts of it to person(s) other than the above named without prior consent of the Head of Department is prohibited.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>k)</strong> I acknowledge and agree that the Company reserves its legal right and authority to upgrade, transfer, replace, sell, retain, and confiscate the Property at all times and at any time without notice at the company's sole and absolute discretion.
  </li>
</ul>

<p style="font-size: 0.78rem; line-height: 1.45; color: #111; margin-bottom: 1rem;">
  The company reserves the right to amend its policies relating to my use of the Equipment and software on the equipment at its sole discretion at any time without prior notice to me.
</p>

<div style="text-align: center; margin: 1rem 0 0.5rem 0; font-weight: 700; font-size: 0.8rem; color: #000; letter-spacing: 1px;">
  *********************************** Equipment Inventory Listing
</div>

<table style="width: 100%; border-collapse: collapse; font-size: 0.7rem; border: 1px solid #444;">
  <thead>
    <tr style="background-color: #f5f5f5;">
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: center; width: 6%;">SN</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 34%;">ITEM DESCRIPTION</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 28%;">SERIAL NO.</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: center; width: 6%;">Qty</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 12%;">CONDITION</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 14%;">REMARKS</th>
    </tr>
  </thead>
  <tbody>
    <!-- Main Equipment Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Main Equipment</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"><strong>{{Laptop_Model}}</strong></td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Serial_Number}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">2</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">HOST Name / PC Name</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{PC_Name}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr style="display: [[Has_Collected]];">
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">3</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Collected by user: <strong>{{Replacement_Laptop_Model}}</strong></td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Replacement_Serial_Number}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">COLLECTED</td>
    </tr>
    <tr style="display: [[Has_Returned]];">
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">4</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Returned to TSG: <strong>{{Returned_Laptop_Model}}</strong></td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Returned_Serial_Number}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">RETURNED</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">RETURNED</td>
    </tr>
    <!-- Accessories Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Accessories</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">POWER ADAPTER</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Power_Adapter}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">2</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">CARRY CASE</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">-</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">3</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Mouse</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Mouse}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">4</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Headset</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Headset}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">5</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Docking</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Docking}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <!-- Software Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Software</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Standard Enterprise Image</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Pre-installed</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">ACTIVE</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
  </tbody>
</table>`;

// Default Desktop Agreement Template matching the user's desktop sample
const DEFAULT_DESKTOP_TEMPLATE = `<div style="text-align: center; margin-bottom: 1.25rem;">
  <img src="ups_logo.svg" alt="UPS Logo" style="height: 58px; width: auto; margin-bottom: 0.25rem; display: block; margin-left: auto; margin-right: auto;">
  <h2 style="margin: 0; font-size: 1.15rem; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; color: #111;">RECEIPT FOR COMPANY PROPERTY</h2>
  <h3 style="margin: 0; font-size: 0.82rem; font-weight: 600; font-style: italic; color: #555;">[Technology Support Group, Region]</h3>
</div>

<table style="width: 100%; border: none; margin-bottom: 1rem; font-size: 0.82rem; border-collapse: collapse;">
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>Employee Name:</strong> {{User_Name}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;"><strong>Employee ID:</strong> {{Employee_ID}}</td>
  </tr>
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>AD ID:</strong> {{AD_ID}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;"><strong>Department:</strong> {{Dept}}</td>
  </tr>
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>Manager:</strong> {{Manager}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;"><strong>Cubicle Number:</strong> {{Cubicle_Number}}</td>
  </tr>
</table>

<p style="font-size: 0.82rem; line-height: 1.55; color: #111; margin-bottom: 1rem;">
  I have read and understood and will fully comply with the UPS policies on Information Use and Security Compliance (IUSC) and the <em><strong>Guidelines of Usage</strong></em> set out below, and I hereby acknowledge receipt of the company property and its related accessories as outlined in the attached Inventory list (the "Property").
</p>

<div style="margin-top: 1.25rem; margin-bottom: 1.25rem; display: flex; justify-content: space-between; font-size: 0.78rem; color: #000; line-height: 1.4;">
  <div style="width: 45%;">
    <p>_____________________________________</p>
    <p><strong>On Behalf of United Parcel Service Pvt Ltd</strong></p>
    <p style="margin-top: 0.35rem;">Date: {{H_O_Date}}</p>
  </div>
  <div style="width: 45%;">
    <p>_____________________________________</p>
    <p><strong>Employee Signature</strong></p>
    <p style="margin-top: 0.35rem;">Date: {{H_O_Date}}</p>
  </div>
</div>

<hr style="border: none; border-top: 1px dashed #bbb; margin: 1rem 0;">

<h3 style="font-size: 0.95rem; font-weight: 700; border-bottom: 1px solid #333; padding-bottom: 2px; margin-bottom: 0.85rem; text-transform: uppercase;">Guidelines of Usage</h3>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.6rem 0 0.3rem 0; color: #222;">General Use & Maintenance</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>a)</strong> I agree to maintain the Property in good working condition and to return it in similar condition upon the termination of my employment with company or as and when requested by my supervisor. In addition, if I no longer have a business need, or the Company deems that I no longer need any of the item(s), I will report this information to my supervisor.
  </li>
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>b)</strong> I agree to use the equipment for its intended business purpose only, unless prior approval is granted otherwise.
  </li>
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>c)</strong> Storage, installation/loading of illegal and/or unapproved hardware or software is strictly prohibited. I will be liable for any disciplinary actions and other recourse as the law provides.
  </li>
</ul>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.6rem 0 0.3rem 0; color: #222;">Loss / Damage</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>d)</strong> I understand that the risk of loss or damage of this asset remains with me to the extent permitted by local law, with the exception of events of <em>force majeure</em>¹, or if I am able to provide reasonable proof to the Company that I have exercised reasonable efforts to avoid such loss or damage.
  </li>
</ul>

<p style="font-size: 0.78rem; line-height: 1.45; color: #111; margin-bottom: 1rem;">
  I will ensure that the Company is notified immediately, or within 24 hours, if any of the item(s) are damaged, destroyed or lost. I understand that I am obligated to submit a report detailing the circumstances pertaining to the loss/damage of the Property, inclusive of a police report where the loss/damage occurred outside company premises (unless the damage is not attributable to my own negligence, misconduct or negligent omission in which case a police report may not be required).
</p>

<div style="margin-top: 0.75rem; font-size: 0.62rem; color: #666; border-top: 1px solid #ddd; padding-top: 0.35rem; line-height: 1.3;">
  ¹ 'Events of "force majeure" include but are not limited to : reasons of acts of God, riots, wars, accidents of transportation, any event outside my control and/or other similar causes ordinarily referred to as force majeure events.
</div>

<div class="page-break"></div>

<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-top: 0.65rem; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>e)</strong> In the event that the Property is damaged through by any reason attributable to me including without limitation by reason of my negligence, misconduct or negligent omission, the repair cost shall be borne by me to the extent permitted by local law.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>f)</strong> If the Property, or any part(s) of it is lost by reason attributable to me, including without limitation by reason of my negligence, misconduct or negligent omission, regardless of whether the loss occurred inside or outside company premises, I shall be responsible to replace the Property with equipment of a similar make and value.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>g)</strong> I understand and acknowledge that the course of action to be taken in Guidelines (f) and/or (g) will be determined by UPS and will depend on the findings of the conducted investigation.
  </li>
</ul>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.75rem 0 0.25rem 0; color: #222; text-transform: uppercase; border-bottom: 1px solid #eee; padding-bottom: 1px;">Security</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>h)</strong> It is my responsibility to ensure that my system is virus free and constantly updated with the latest virus scan. All external files/email are to be scanned before use.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>i)</strong> I understand and acknowledge that the company has the legal right and authority to conduct unannounced inspection of all hardware and software. I understand that I must produce the Property upon demand and without delay in the event of such a request by the company.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>j)</strong> Lending of this Property or parts of it to person(s) other than the above named without prior consent of the Head of Department is prohibited.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>k)</strong> I acknowledge and agree that the Company reserves its legal right and authority to upgrade, transfer, replace, sell, retain, and confiscate the Property at all times and at any time without notice at the company's sole and absolute discretion.
  </li>
</ul>

<p style="font-size: 0.78rem; line-height: 1.45; color: #111; margin-bottom: 1rem;">
  The company reserves the right to amend its policies relating to my use of the Equipment and software on the equipment at its sole discretion at any time without prior notice to me.
</p>

<div style="text-align: center; margin: 1rem 0 0.25rem 0; font-weight: 700; font-size: 0.8rem; color: #000; letter-spacing: 1px;">
  ************************** Equipment**************************
</div>

<div style="text-align: left; font-weight: 700; font-size: 0.8rem; text-decoration: underline; margin-bottom: 0.5rem; color: #000;">
  Inventory Listing
</div>

<table style="width: 100%; border-collapse: collapse; font-size: 0.7rem; border: 1px solid #444;">
  <thead>
    <tr style="background-color: #f5f5f5;">
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: center; width: 6%;">SN</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 34%;">ITEM DESCRIPTION</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 28%;">SERIAL NO.</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: center; width: 6%;">Qty</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 12%;">CONDITION</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 14%;">REMARKS</th>
    </tr>
  </thead>
  <tbody>
    <!-- Main Equipment Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Main Equipment</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Desktop: <strong>{{Desktop_Model}}</strong></td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Serial_Number}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">HOST Name:</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{PC_Name}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
    </tr>
    <!-- Accessories Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Accessories</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Keyboard</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Keyboard}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">2</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Mouse</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Mouse}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">3</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Headset</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Headset}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">4</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">5</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">6</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
    </tr>
    <!-- Software Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Software</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">2</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">&nbsp;</td>
    </tr>
  </tbody>
</table>`;

// Default MacBook Agreement Template
const DEFAULT_MACBOOK_TEMPLATE = `<div style="text-align: center; margin-bottom: 1.25rem;">
  <img src="ups_logo.svg" alt="UPS Logo" style="height: 58px; width: auto; margin-bottom: 0.25rem; display: block; margin-left: auto; margin-right: auto;">
  <h2 style="margin: 0; font-size: 1.15rem; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; color: #111;">RECEIPT FOR COMPANY PROPERTY</h2>
  <h3 style="margin: 0; font-size: 0.82rem; font-weight: 600; font-style: italic; color: #555;">[Technology Support Group, Region]</h3>
</div>

<table style="width: 100%; border: none; margin-bottom: 1rem; font-size: 0.82rem; border-collapse: collapse;">
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>Employee Name:</strong> {{User_Name}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;"><strong>Employee ID:</strong> {{Employee_ID}}</td>
  </tr>
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>AD ID:</strong> {{AD_ID}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;"><strong>Department:</strong> {{Dept}}</td>
  </tr>
  <tr style="border: none;">
    <td style="width: 60%; border: none; padding: 4px 0; color: #000;"><strong>Manager:</strong> {{Manager}}</td>
    <td style="width: 40%; border: none; padding: 4px 0; color: #000;">&nbsp;</td>
  </tr>
</table>

<p style="font-size: 0.82rem; line-height: 1.55; color: #111; margin-bottom: 1rem;">
  I have read and understood and will fully comply with the UPS policies on Information Use and Security Compliance (IUSC) and the <em><strong>Guidelines of Usage</strong></em> set out below, and I hereby acknowledge receipt of the company property and its related accessories as outlined in the attached Inventory list (the "Property").
</p>

<div style="margin-top: 1.25rem; margin-bottom: 1.25rem; display: flex; justify-content: space-between; font-size: 0.78rem; color: #000; line-height: 1.4;">
  <div style="width: 45%;">
    <p>_____________________________________</p>
    <p><strong>On Behalf of United Parcel Service Pvt Ltd</strong></p>
    <p style="margin-top: 0.35rem;">Date: {{H_O_Date}}</p>
  </div>
  <div style="width: 45%;">
    <p>_____________________________________</p>
    <p><strong>Employee Signature</strong></p>
    <p style="margin-top: 0.35rem;">Date: {{H_O_Date}}</p>
  </div>
</div>

<hr style="border: none; border-top: 1px dashed #bbb; margin: 1rem 0;">

<h3 style="font-size: 0.95rem; font-weight: 700; border-bottom: 1px solid #333; padding-bottom: 2px; margin-bottom: 0.85rem; text-transform: uppercase;">Guidelines of Usage</h3>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.6rem 0 0.3rem 0; color: #222;">General Use & Maintenance</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>a)</strong> I agree to maintain the Property in good working condition and to return it in similar condition upon the termination of my employment with company or as and when requested by my supervisor. In addition, if I no longer have a business need, or the Company deems that I no longer need any of the item(s), I will report this information to my supervisor.
  </li>
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>b)</strong> I agree to use the equipment for its intended business purpose only, unless prior approval is granted otherwise.
  </li>
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>c)</strong> Storage, installation/loading of illegal and/or unapproved hardware or software is strictly prohibited. I will be liable for any disciplinary actions and other recourse as the law provides.
  </li>
</ul>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.6rem 0 0.3rem 0; color: #222;">Loss / Damage</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.4rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>d)</strong> I understand that the risk of loss or damage of this asset remains with me to the extent permitted by local law, with the exception of events of <em>force majeure</em>¹, or if I am able to provide reasonable proof to the Company that I have exercised reasonable efforts to avoid such loss or damage.
  </li>
</ul>

<p style="font-size: 0.78rem; line-height: 1.45; color: #111; margin-bottom: 1rem;">
  I will ensure that the Company is notified immediately, or within 24 hours, if any of the item(s) are damaged, destroyed or lost. I understand that I am obligated to submit a report detailing the circumstances pertaining to the loss/damage of the Property, inclusive of a police report where the loss/damage occurred outside company premises (unless the damage is not attributable to my own negligence, misconduct or negligent omission in which case a police report may not be required).
</p>

<div style="margin-top: 0.75rem; font-size: 0.62rem; color: #666; border-top: 1px solid #ddd; padding-top: 0.35rem; line-height: 1.3;">
  ¹ 'Events of "force majeure" include but are not limited to : reasons of acts of God, riots, wars, accidents of transportation, any event outside my control and/or other similar causes ordinarily referred to as force majeure events.
</div>

<div class="page-break"></div>

<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-top: 0.65rem; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>e)</strong> In the event that the Property is damaged through by any reason attributable to me including without limitation by reason of my negligence, misconduct or negligent omission, the repair cost shall be borne by me to the extent permitted by local law.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>f)</strong> If the Property, or any part(s) of it is lost by reason attributable to me, including without limitation by reason of my negligence, misconduct or negligent omission, regardless of whether the loss occurred inside or outside company premises, I shall be responsible to replace the Property with equipment of a similar make and value.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>g)</strong> I understand and acknowledge that the course of action to be taken in Guidelines (f) and/or (g) will be determined by UPS and will depend on the findings of the conducted investigation.
  </li>
</ul>

<h4 style="font-size: 0.82rem; font-weight: 700; margin: 0.75rem 0 0.25rem 0; color: #222; text-transform: uppercase; border-bottom: 1px solid #eee; padding-bottom: 1px;">Security</h4>
<ul style="font-size: 0.78rem; list-style-type: none; padding-left: 0; margin-bottom: 0.85rem; line-height: 1.45;">
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>h)</strong> It is my responsibility to ensure that my system is virus free and constantly updated with the latest virus scan. All external files/email are to be scanned before use.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>i)</strong> I understand and acknowledge that the company has the legal right and authority to conduct unannounced inspection of all hardware and software. I understand that I must produce the Property upon demand and without delay in the event of such a request by the company.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>j)</strong> Lending of this Property or parts of it to person(s) other than the above named without prior consent of the Head of Department is prohibited.
  </li>
  <li style="margin-bottom: 0.45rem; padding-left: 1.25rem; text-indent: -1.25rem;">
    <strong>k)</strong> I acknowledge and agree that the Company reserves its legal right and authority to upgrade, transfer, replace, sell, retain, and confiscate the Property at all times and at any time without notice at the company's sole and absolute discretion.
  </li>
</ul>

<p style="font-size: 0.78rem; line-height: 1.45; color: #111; margin-bottom: 1rem;">
  The company reserves the right to amend its policies relating to my use of the Equipment and software on the equipment at its sole discretion at any time without prior notice to me.
</p>

<div style="text-align: center; margin: 1rem 0 0.5rem 0; font-weight: 700; font-size: 0.8rem; color: #000; letter-spacing: 1px;">
  *********************************** Equipment Inventory Listing
</div>

<table style="width: 100%; border-collapse: collapse; font-size: 0.7rem; border: 1px solid #444;">
  <thead>
    <tr style="background-color: #f5f5f5;">
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: center; width: 6%;">SN</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 34%;">ITEM DESCRIPTION</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 28%;">SERIAL NO.</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: center; width: 6%;">Qty</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 12%;">CONDITION</th>
      <th style="border: 1px solid #444; padding: 4px 6px; text-align: left; width: 14%;">REMARKS</th>
    </tr>
  </thead>
  <tbody>
    <!-- Main Equipment Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Main Equipment</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">MacBook: <strong>{{MacBook_Model}}</strong></td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Serial_Number}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">2</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">HOST Name / PC Name</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{PC_Name}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr style="display: [[Has_Collected]];">
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">3</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Collected by user: <strong>{{Replacement_Laptop_Model}}</strong></td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Replacement_Serial_Number}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">COLLECTED</td>
    </tr>
    <tr style="display: [[Has_Returned]];">
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">4</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Returned to TSG: <strong>{{Returned_Laptop_Model}}</strong></td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Returned_Serial_Number}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">RETURNED</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">RETURNED</td>
    </tr>
    <!-- Accessories Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Accessories</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">USB-C POWER ADAPTER</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">-</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">2</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">USB-C CHARGING CABLE</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">-</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">3</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">CARRY CASE / SLEEVE</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">-</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">4</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Mouse</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Mouse}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">5</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Headset</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">{{Headset}}</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
    <!-- Software Section -->
    <tr style="background-color: #eee; font-weight: 700;">
      <td colspan="6" style="border: 1px solid #444; padding: 3px 6px;">Software</td>
    </tr>
    <tr>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">macOS Standard Image</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">Pre-installed</td>
      <td style="border: 1px solid #444; padding: 4px 6px; text-align: center;">1</td>
      <td style="border: 1px solid #444; padding: 4px 6px;">NEW</td>
      <td style="border: 1px solid #444; padding: 4px 6px;"></td>
    </tr>
  </tbody>
</table>`;

// Sample Data for Testing (Based on User's Excel columns)
const SAMPLE_DATA = [
  {
    "S.NO": "1",
    "Laptop Model": "ThinkPad T14 Gen6 R7_PRO_ 32G 1T 11D",
    "Serial Number": "5FX4Z73",
    "PC Name": "LAP-ENG-SREED",
    "User Name": "Samantha Reed",
    "AD ID": "sreed",
    "Employee ID": "2026904",
    "Dept": "Product Engineering",
    "Manager": "Richard Hendricks",
    "Directors": "Jared Dunn",
    "H/O Date": "15/06/2026",
    "Headset": "Jabra Evolve2 65",
    "Docking": "Dell USB-C Dual Dock",
    "Mouse": "Logitech MX Master 3S",
    "Power Adapter": "PA-65W-9041",
    "Replacement Laptop Model": "ThinkPad T14 Gen4 R7_PRO_ 32G 1T 11D",
    "Replacement Serial Number": "PF3X9Y2Z",
    "Returned Laptop Model": "ThinkPad T14 Gen3 R7_PRO 32G 512G 11D",
    "Returned Laptop Serial Number": "PF4CFLJN"
  },
  {
    "S.NO": "2",
    "Laptop Model": "Dell Pro 14 XCTO Base Laptop",
    "Serial Number": "C02G29XQMD6M",
    "PC Name": "LAP-OPS-MVANCE",
    "User Name": "Marcus Vance",
    "AD ID": "mvance",
    "Employee ID": "2024312",
    "Dept": "Customer Operations",
    "Manager": "Erlich Bachman",
    "Directors": "Laurie Bream",
    "H/O Date": "12/06/2026",
    "Headset": "Logitech H390",
    "Docking": "Caldigit TS4 Thunderbolt Dock",
    "Mouse": "Apple Magic Mouse",
    "Power Adapter": "PA-DELL-3120",
    "Replacement Laptop Model": "",
    "Replacement Serial Number": "",
    "Returned Laptop Model": "",
    "Returned Laptop Serial Number": ""
  }
];

// Elements
const elements = {
  templateEditor: document.getElementById('template-editor'),
  btnUploadTemplate: document.getElementById('btn-upload-template'),
  templateFileInput: document.getElementById('template-file-input'),
  btnResetTemplate: document.getElementById('btn-reset-template'),
  assetTypeSelect: document.getElementById('asset-type-select'),
  placeholderTagsList: document.getElementById('placeholder-tags-list'),
  
  excelDropzone: document.getElementById('excel-dropzone'),
  excelFileInput: document.getElementById('excel-file-input'),
  pasteDataInput: document.getElementById('paste-data-input'),
  btnParsePaste: document.getElementById('btn-parse-paste'),
  btnLoadSampleData: document.getElementById('btn-load-sample-data'),
  
  dataPreviewSection: document.getElementById('data-preview-section'),
  parsedCountIndicator: document.getElementById('parsed-count-indicator'),
  dataTableHeaders: document.getElementById('data-table-headers'),
  dataTableBody: document.getElementById('data-table-body'),
  btnClearData: document.getElementById('btn-clear-data'),
  
  mappingFieldsContainer: document.getElementById('mapping-fields-container'),
  btnAutoMap: document.getElementById('btn-auto-map'),
  
  btnPrevPreview: document.getElementById('btn-prev-preview'),
  btnNextPreview: document.getElementById('btn-next-preview'),
  currentRecordNum: document.getElementById('current-record-num'),
  totalRecordsNum: document.getElementById('total-records-num'),
  previewPagination: document.getElementById('preview-pagination'),
  agreementPreviewSheet: document.getElementById('agreement-preview-sheet'),
  
  btnPrintCurrent: document.getElementById('btn-print-current'),
  btnDownloadMdCurrent: document.getElementById('btn-download-md-current'),
  btnEsignCurrent: document.getElementById('btn-esign-current'),
  btnPrintAll: document.getElementById('btn-print-all'),
  btnZipAll: document.getElementById('btn-zip-all'),
  btnEsignAll: document.getElementById('btn-esign-all'),
  printAllContainer: document.getElementById('print-all-container'),
  
  // Theme
  darkThemeBtn: document.getElementById('dark-theme-btn'),
  lightThemeBtn: document.getElementById('light-theme-btn'),
  
  // Tabs
  btnTabTemplate: document.getElementById('btn-tab-template'),
  btnTabData: document.getElementById('btn-tab-data'),
  btnTabMapping: document.getElementById('btn-tab-mapping'),
  btnTabEdit: document.getElementById('btn-tab-edit'),
  editRecordFormContainer: document.getElementById('edit-record-form-container'),
  btnAddRecord: document.getElementById('btn-add-record'),
  btnDeleteRecord: document.getElementById('btn-delete-record'),
  btnStartManual: document.getElementById('btn-start-manual'),
  editEmptyState: document.getElementById('edit-empty-state'),
  
  // Step Titles
  currentStepTitle: document.getElementById('current-step-title'),
  currentStepSubtitle: document.getElementById('current-step-subtitle'),
  
  // Badges & Stats
  statPlaceholdersCount: document.getElementById('stat-placeholders-count'),
  statRecordsCount: document.getElementById('stat-records-count'),
  dataCountBadge: document.getElementById('data-count-badge'),
  unmappedBadge: document.getElementById('unmapped-badge'),
  bulkCountIndicator: document.getElementById('bulk-count-indicator')
};

// Start App
document.addEventListener('DOMContentLoaded', () => {
  if (window.marked && window.marked.setOptions) {
    window.marked.setOptions({
      breaks: true,
      gfm: true
    });
  }
  initLucide();
  initTheme();
  populateLaptopModelsDatalist();
  if (checkAndLaunchESignPortal()) {
    return;
  }
  loadDefaultTemplate();
  registerEvents();
  checkMappingStatus();
  syncReplacementInputs();
});

function populateLaptopModelsDatalist() {
  const datalist = document.getElementById('laptop-models-datalist');
  if (!datalist) return;
  datalist.innerHTML = '';
  Object.entries(LAPTOP_MAKES_AND_MODELS).forEach(([make, models]) => {
    models.forEach(model => {
      const opt = document.createElement('option');
      opt.value = model;
      opt.label = `${make} - ${model}`;
      datalist.appendChild(opt);
    });
  });
}

function initLucide() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// Theme management
function initTheme() {
  const isLight = localStorage.getItem('light-theme') === 'true';
  if (isLight) {
    document.body.classList.add('light-theme');
    elements.darkThemeBtn.classList.remove('active');
    elements.lightThemeBtn.classList.add('active');
  }
}

function setTheme(theme) {
  if (theme === 'light') {
    document.body.classList.add('light-theme');
    elements.darkThemeBtn.classList.remove('active');
    elements.lightThemeBtn.classList.add('active');
    localStorage.setItem('light-theme', 'true');
  } else {
    document.body.classList.remove('light-theme');
    elements.darkThemeBtn.classList.add('active');
    elements.lightThemeBtn.classList.remove('active');
    localStorage.setItem('light-theme', 'false');
  }
}

// Template Actions
function loadDefaultTemplate() {
  if (appState.assetType === 'laptop') {
    appState.laptopTemplate = DEFAULT_TEMPLATE;
    appState.template = DEFAULT_TEMPLATE;
  } else if (appState.assetType === 'desktop') {
    appState.desktopTemplate = DEFAULT_DESKTOP_TEMPLATE;
    appState.template = DEFAULT_DESKTOP_TEMPLATE;
  } else if (appState.assetType === 'macbook') {
    appState.macbookTemplate = DEFAULT_MACBOOK_TEMPLATE;
    appState.template = DEFAULT_MACBOOK_TEMPLATE;
  }
  elements.templateEditor.value = appState.template;
  parseTemplatePlaceholders();
}

function parseTemplatePlaceholders() {
  const text = elements.templateEditor.value;
  appState.template = text;
  
  if (appState.assetType === 'laptop') {
    appState.laptopTemplate = text;
  } else if (appState.assetType === 'desktop') {
    appState.desktopTemplate = text;
  } else if (appState.assetType === 'macbook') {
    appState.macbookTemplate = text;
  }
  
  // Regex to extract placeholders {{placeholder_name}}
  const regex = /\{\{\s*([a-zA-Z0-9_\-\s]+)\s*\}\}/g;
  const tags = new Set();
  let match;
  while ((match = regex.exec(text)) !== null) {
    tags.add(match[1].trim());
  }
  
  appState.placeholders = Array.from(tags);
  updatePlaceholderUI();
  updateMappingUI();
  updatePreview();
}

function processTemplateFile(file) {
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();
  
  if (ext === 'docx') {
    const reader = new FileReader();
    reader.onload = function(e) {
      const arrayBuffer = e.target.result;
      if (!window.mammoth) {
        alert("Mammoth library is not loaded yet. Check internet connection.");
        return;
      }
      window.mammoth.convertToMarkdown({arrayBuffer: arrayBuffer})
        .then(function(result) {
          elements.templateEditor.value = result.value;
          parseTemplatePlaceholders();
        })
        .catch(function(err) {
          alert("Error reading DOCX Word document: " + err.message);
        });
    };
    reader.readAsArrayBuffer(file);
  } else if (ext === 'pdf') {
    const reader = new FileReader();
    reader.onload = function(e) {
      const arrayBuffer = e.target.result;
      if (!window.pdfjsLib) {
        alert("PDF.js library is not loaded yet. Check internet connection.");
        return;
      }
      
      // Set PDF.js worker URL (essential)
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      
      const loadingTask = window.pdfjsLib.getDocument({data: arrayBuffer});
      loadingTask.promise.then(async function(pdf) {
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map(item => item.str).join(' ');
          fullText += pageText + '\n\n';
        }
        elements.templateEditor.value = fullText;
        parseTemplatePlaceholders();
      }).catch(function(err) {
        alert("Error parsing PDF file: " + err.message);
      });
    };
    reader.readAsArrayBuffer(file);
  } else if (ext === 'txt' || ext === 'md') {
    const reader = new FileReader();
    reader.onload = function(e) {
      elements.templateEditor.value = e.target.result;
      parseTemplatePlaceholders();
    };
    reader.readAsText(file);
  } else {
    alert("Unsupported template file type. Please upload a Word (.docx), PDF (.pdf), Text (.txt) or Markdown (.md) file.");
  }
}

function updatePlaceholderUI() {
  const list = elements.placeholderTagsList;
  list.innerHTML = '';
  
  elements.statPlaceholdersCount.textContent = appState.placeholders.length;
  
  if (appState.placeholders.length === 0) {
    list.innerHTML = '<span class="empty-tag">No placeholders detected. Add some using {{name}} syntax.</span>';
    return;
  }
  
  appState.placeholders.forEach(tag => {
    const tagEl = document.createElement('span');
    tagEl.className = 'placeholder-tag';
    tagEl.innerHTML = `<i data-lucide="tag" style="width: 11px; height: 11px; margin-right: 4px;"></i> ${tag}`;
    list.appendChild(tagEl);
  });
  initLucide();
}

// Tab Actions
function switchTab(tabId) {
  // Update nav buttons active state
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  const activeBtn = document.querySelector(`[data-tab="${tabId}"]`);
  if (activeBtn) activeBtn.classList.add('active');

  // Update visible panels
  document.querySelectorAll('.step-panel').forEach(panel => {
    panel.classList.remove('active');
    panel.style.display = 'none';
  });
  const activePanel = document.getElementById(tabId);
  if (activePanel) {
    activePanel.style.display = 'flex';
    // Trigger transition reflow
    setTimeout(() => {
      activePanel.classList.add('active');
    }, 10);
  }

  // Update titles
  if (tabId === 'template-tab') {
    elements.currentStepTitle.textContent = 'Agreement Template';
    elements.currentStepSubtitle.textContent = 'Draft your agreement and define custom placeholders';
  } else if (tabId === 'data-tab') {
    elements.currentStepTitle.textContent = 'Import Employee & Asset Data';
    elements.currentStepSubtitle.textContent = 'Load lists from Excel spreadsheets, CSVs, or copy-paste text';
  } else if (tabId === 'mapping-tab') {
    elements.currentStepTitle.textContent = 'Map Placeholders';
    elements.currentStepSubtitle.textContent = 'Link the template placeholders with data columns';
    updateMappingUI();
  } else if (tabId === 'edit-tab') {
    elements.currentStepTitle.textContent = 'Manual Record Editor';
    elements.currentStepSubtitle.textContent = 'Add, delete, or edit record values manually';
    renderManualEditForm();
  }
}

// Data Parsing
function handleDataParsed(headers, rows) {
  if (headers.length > 0) {
    const normalizedHeaders = headers.map(h => h.replace(/[\s_\-\/\\()]/g, '').toLowerCase());
    
    // Check how many collected headers we have
    const collectedHeadersCount = normalizedHeaders.filter(alias => 
      alias.includes('collected') || alias.includes('replacement')
    ).length;
    
    if (collectedHeadersCount === 0) {
      if (!headers.includes("Replacement Laptop Model")) headers.push("Replacement Laptop Model");
      if (!headers.includes("Replacement Serial Number")) headers.push("Replacement Serial Number");
    } else if (collectedHeadersCount === 1) {
      // Find that header
      const existingHeader = headers.find(h => {
        const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
        return norm.includes('collected') || norm.includes('replacement');
      });
      // Classify it
      const normH = existingHeader.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
      const isModel = normH.includes('model') || normH.includes('desc') || normH.includes('name') || normH.includes('type') || normH.includes('info');
      
      if (isModel) {
        if (!headers.includes("Replacement Serial Number")) headers.push("Replacement Serial Number");
      } else {
        if (!headers.includes("Replacement Laptop Model")) headers.push("Replacement Laptop Model");
      }
    }
    
    // Check how many returned headers we have
    const returnedHeadersCount = normalizedHeaders.filter(alias => 
      alias.includes('returned') || alias.includes('received') || alias.includes('tsg')
    ).length;
    
    if (returnedHeadersCount === 0) {
      if (!headers.includes("Returned Laptop Model")) headers.push("Returned Laptop Model");
      if (!headers.includes("Returned Laptop Serial Number")) headers.push("Returned Laptop Serial Number");
    } else if (returnedHeadersCount === 1) {
      // Find that header
      const existingHeader = headers.find(h => {
        const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
        return norm.includes('returned') || norm.includes('received') || norm.includes('tsg');
      });
      // Classify it
      const normH = existingHeader.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
      const isModel = normH.includes('model') || normH.includes('desc') || normH.includes('name') || normH.includes('type') || normH.includes('info');
      
      if (isModel) {
        if (!headers.includes("Returned Laptop Serial Number")) headers.push("Returned Laptop Serial Number");
      } else {
        if (!headers.includes("Returned Laptop Model")) headers.push("Returned Laptop Model");
      }
    }
    
    // Also ensure every row has these keys
    appState.headers = headers;
    const special = resolveSpecialMappings();
    const modelHeader = special.collectedModelHeader || "Replacement Laptop Model";
    const serialHeader = special.collectedSerialHeader || "Replacement Serial Number";
    const retModelHeader = special.returnedModelHeader || "Returned Laptop Model";
    const retSerialHeader = special.returnedSerialHeader || "Returned Laptop Serial Number";
    
    rows.forEach(row => {
      if (row[modelHeader] === undefined) {
        row[modelHeader] = "";
      }
      if (row[serialHeader] === undefined) {
        row[serialHeader] = "";
      }
      if (row[retModelHeader] === undefined) {
        row[retModelHeader] = "";
      }
      if (row[retSerialHeader] === undefined) {
        row[retSerialHeader] = "";
      }
    });
  }

  appState.headers = headers;
  appState.rows = rows;
  appState.currentPreviewIndex = 0;
  
  // Updates UI
  elements.statRecordsCount.textContent = rows.length;
  elements.dataCountBadge.textContent = rows.length;
  elements.dataCountBadge.style.display = rows.length > 0 ? 'inline-block' : 'none';
  elements.bulkCountIndicator.textContent = rows.length;
  
  // Update Table
  renderDataTable();
  
  // Auto Map placeholders
  autoMapColumns();
  
  // Update elements active states
  const hasData = rows.length > 0;
  elements.btnPrintCurrent.disabled = !hasData;
  elements.btnDownloadMdCurrent.disabled = !hasData;
  if (elements.btnEsignCurrent) elements.btnEsignCurrent.disabled = !hasData;
  elements.btnPrintAll.disabled = !hasData;
  elements.btnZipAll.disabled = !hasData;
  if (elements.btnEsignAll) elements.btnEsignAll.disabled = !hasData;
  
  if (hasData) {
    elements.previewPagination.style.display = 'flex';
    elements.totalRecordsNum.textContent = rows.length;
    elements.currentRecordNum.textContent = 1;
  } else {
    elements.previewPagination.style.display = 'none';
  }
  
  updatePreview();
  checkMappingStatus();
  syncReplacementInputs();
}

function renderDataTable() {
  const headerRow = elements.dataTableHeaders;
  const tbody = elements.dataTableBody;
  
  headerRow.innerHTML = '';
  tbody.innerHTML = '';
  
  if (appState.rows.length === 0) {
    elements.dataPreviewSection.style.display = 'none';
    elements.parsedCountIndicator.textContent = '0';
    return;
  }
  
  elements.dataPreviewSection.style.display = 'block';
  elements.parsedCountIndicator.textContent = appState.rows.length;
  
  // Render Headers
  appState.headers.forEach(h => {
    const th = document.createElement('th');
    th.textContent = h;
    headerRow.appendChild(th);
  });
  
  // Render Rows (Cap at 25 for preview sheet to prevent lag)
  const previewRows = appState.rows.slice(0, 25);
  previewRows.forEach(row => {
    const tr = document.createElement('tr');
    appState.headers.forEach(h => {
      const td = document.createElement('td');
      td.textContent = row[h] || '';
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
}

// Copy-Paste TSV Parser
function parsePastedTSV() {
  const pasteText = elements.pasteDataInput.value.trim();
  if (!pasteText) {
    alert("Please paste tabular data from Excel/TSV before parsing.");
    return;
  }
  
  try {
    const lines = pasteText.split(/\r?\n/);
    if (lines.length === 0 || lines[0].trim() === '') {
      throw new Error("No readable text found.");
    }
    
    // Use tab separator if tab exists, otherwise split by 2+ consecutive spaces
    const separator = lines[0].includes('\t') ? '\t' : / {2,}/;
    const firstLineCells = lines[0].split(separator).map(h => h.trim());
    
    // Detect if first line contains header keywords vs data by checking matching headers count
    let matchingHeaderCount = 0;
    const normalizedFrozen = getFrozenHeaders().map(h => h.replace(/[\s_\-\/\\()]/g, '').toLowerCase());
    
    firstLineCells.forEach(cell => {
      const normCell = cell.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
      if (normalizedFrozen.includes(normCell) && normCell !== '') {
        matchingHeaderCount++;
      }
    });
    
    // If 3 or more cells match frozen headers, it is a header row!
    const hasHeaderRow = matchingHeaderCount >= 3;
    
    let headers = [];
    let startLineIndex = 1;
    
    if (hasHeaderRow) {
      headers = firstLineCells.filter(h => h !== '');
      startLineIndex = 1;
    } else {
      headers = [...getFrozenHeaders()];
      startLineIndex = 0;
    }
    
    // Parse data rows
    const rows = [];
    for (let i = startLineIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const cells = lines[i].split(separator).map(c => c.trim());
      const rowObj = {};
      
      headers.forEach((header, colIndex) => {
        rowObj[header] = cells[colIndex] !== undefined ? cells[colIndex] : '';
      });
      
      rows.push(rowObj);
    }
    
    if (rows.length === 0) {
      throw new Error("Found headers, but no data records were found.");
    }
    
    handleDataParsed(headers, rows);
    elements.pasteDataInput.value = ''; // clear input
    switchTab('mapping-tab'); // move to mapping step
    
  } catch (error) {
    alert("Error parsing pasted data: " + error.message);
  }
}

// Excel & CSV File Uploader
function processExcelFile(file) {
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, {type: 'array'});
      
      if (workbook.SheetNames.length === 0) {
        throw new Error("The file contains no worksheets.");
      }
      
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      
      // Convert to JSON with header rows
      const sheetData = XLSX.utils.sheet_to_json(worksheet, {header: 1});
      if (sheetData.length === 0) {
        throw new Error("The worksheet appears to be empty.");
      }
      
      // Filter out empty rows
      const nonEmptyRows = sheetData.filter(r => r && r.length > 0);
      if (nonEmptyRows.length === 0) {
        throw new Error("The worksheet contains no text rows.");
      }
      
      const firstRowCells = nonEmptyRows[0].map(h => String(h).trim());
      
      // Detect if first row contains header keywords vs data by checking matching headers count
      let matchingHeaderCount = 0;
      const normalizedFrozen = getFrozenHeaders().map(h => h.replace(/[\s_\-\/\\()]/g, '').toLowerCase());
      
      firstRowCells.forEach(cell => {
        const normCell = cell.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
        if (normalizedFrozen.includes(normCell) && normCell !== '') {
          matchingHeaderCount++;
        }
      });
      
      // If 3 or more cells match frozen headers, it is a header row!
      const hasHeaderRow = matchingHeaderCount >= 3;
      
      let headers = [];
      let startRowIndex = 1;
      
      if (hasHeaderRow) {
        headers = firstRowCells.filter(h => h !== '');
        startRowIndex = 1;
      } else {
        headers = [...getFrozenHeaders()];
        startRowIndex = 0;
      }
      
      const rows = [];
      for (let i = startRowIndex; i < nonEmptyRows.length; i++) {
        const rowData = nonEmptyRows[i];
        const rowObj = {};
        let rowHasData = false;
        
        headers.forEach((header, index) => {
          const val = rowData[index] !== undefined ? String(rowData[index]).trim() : '';
          rowObj[header] = val;
          if (val !== '') rowHasData = true;
        });
        
        if (rowHasData) {
          rows.push(rowObj);
        }
      }
      
      if (rows.length === 0) {
        throw new Error("No data records found below the header row.");
      }
      
      handleDataParsed(headers, rows);
      switchTab('mapping-tab');
      
    } catch (err) {
      alert("Error reading Excel/CSV file: " + err.message);
    }
  };
  
  reader.onerror = function() {
    alert("Failed to read the file.");
  };
  
  reader.readAsArrayBuffer(file);
}

// Mapping Fields UI
function updateMappingUI() {
  const container = elements.mappingFieldsContainer;
  container.innerHTML = '';
  
  if (appState.placeholders.length === 0 || appState.headers.length === 0) {
    container.innerHTML = `
      <div class="empty-mapping">
        <i data-lucide="alert-circle"></i>
        <p>Please ensure you have both a template containing <code>{{placeholders}}</code> and a loaded data source.</p>
      </div>
    `;
    initLucide();
    return;
  }
  
  appState.placeholders.forEach(placeholder => {
    const row = document.createElement('div');
    row.className = 'mapping-row';
    
    // Tag col
    const tagCol = document.createElement('div');
    tagCol.className = 'mapping-tag-col';
    tagCol.innerHTML = `<span class="placeholder-tag"><i data-lucide="tag" style="width: 11px; height: 11px; margin-right: 4px;"></i> ${placeholder}</span>`;
    
    // Arrow col
    const arrowCol = document.createElement('div');
    arrowCol.className = 'mapping-arrow-col';
    arrowCol.innerHTML = '<i data-lucide="arrow-right"></i>';
    
    // Select dropdown col
    const selectCol = document.createElement('div');
    selectCol.className = 'mapping-select-col';
    
    const select = document.createElement('select');
    select.dataset.placeholder = placeholder;
    
    // Default empty option
    const defOpt = document.createElement('option');
    defOpt.value = '';
    defOpt.textContent = '-- Ignore Placeholder --';
    select.appendChild(defOpt);
    
    // Header options
    appState.headers.forEach(h => {
      const opt = document.createElement('option');
      opt.value = h;
      opt.textContent = h;
      if (appState.mapping[placeholder] === h) {
        opt.selected = true;
      }
      select.appendChild(opt);
    });
    
    select.addEventListener('change', (e) => {
      appState.mapping[placeholder] = e.target.value;
      updatePreview();
      checkMappingStatus();
      syncReplacementInputs();
    });
    
    selectCol.appendChild(select);
    
    row.appendChild(tagCol);
    row.appendChild(arrowCol);
    row.appendChild(selectCol);
    
    container.appendChild(row);
  });
  
  initLucide();
}

// Auto map columns to placeholders
function autoMapColumns() {
  if (appState.placeholders.length === 0 || appState.headers.length === 0) return;
  
  appState.placeholders.forEach(placeholder => {
    // Normalise name (remove spaces, underscores, dashes, slashes, parentheses, lowercase)
    const normPlaceholder = placeholder.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
    
    let matchedHeader = '';
    
    // 1. Try exact normalized match
    for (let h of appState.headers) {
      const normH = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
      if (normH === normPlaceholder) {
        matchedHeader = h;
        break;
      }
    }
    
    // 2. Try substring match if no match found
    if (!matchedHeader) {
      for (let h of appState.headers) {
        const normH = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
        
        // Prevent false positive cross-matching between main laptop and replacement/returned laptop
        const placeholderHasReplacement = normPlaceholder.includes('replacement') || normPlaceholder.includes('collected');
        const headerHasReplacement = normH.includes('replacement') || normH.includes('collected');
        if (placeholderHasReplacement !== headerHasReplacement) {
          continue;
        }
        
        const placeholderHasReturned = normPlaceholder.includes('returned') || normPlaceholder.includes('received') || normPlaceholder.includes('tsg');
        const headerHasReturned = normH.includes('returned') || normH.includes('received') || normH.includes('tsg');
        if (placeholderHasReturned !== headerHasReturned) {
          continue;
        }

        if (normH.includes(normPlaceholder) || normPlaceholder.includes(normH)) {
          matchedHeader = h;
          break;
        }
      }
    }
    
    // 3. Try alias lists match and heuristic rules
    if (!matchedHeader) {
      let type = '';
      let aliases = [];
      const isCollectedModelPlaceholder = ['replacementlaptopmodel', 'replacementmodel', 'collectedlaptopmodel', 'collectedbyusermodel', 'collectedlaptop', 'collectedbyuser'].includes(normPlaceholder);
      const isCollectedSerialPlaceholder = ['replacementserialnumber', 'replacementserial', 'collectedlaptopserialnumber', 'collectedbyuserserialnumber', 'collectedserial', 'collectedbyserial'].includes(normPlaceholder);
      const isReturnedModelPlaceholder = ['returnedlaptopmodel', 'returnedmodel', 'returnedtotsgmodel', 'returnedtotsg'].includes(normPlaceholder);
      const isReturnedSerialPlaceholder = ['returnedlaptopserialnumber', 'returnedserialnumber', 'returnedlaptopserial', 'returnedserial', 'returnedtotsgserialnumber', 'returnedtotsgserial'].includes(normPlaceholder);

      if (isCollectedModelPlaceholder) {
        type = 'collected_model';
        aliases = ALIASES_COLLECTED_MODEL;
      } else if (isCollectedSerialPlaceholder) {
        type = 'collected_serial';
        aliases = ALIASES_COLLECTED_SERIAL;
      } else if (isReturnedModelPlaceholder) {
        type = 'returned_model';
        aliases = ALIASES_RETURNED_MODEL;
      } else if (isReturnedSerialPlaceholder) {
        type = 'returned_serial';
        aliases = ALIASES_RETURNED_SERIAL;
      }

      if (type) {
        matchedHeader = findHeaderWithAliases(aliases, '', type);
      }
    }
    
    // 4. Try fallbacks for Laptop_Model, Desktop_Model and MacBook_Model cross-matching
    if (!matchedHeader) {
      if (normPlaceholder === 'desktopmodel') {
        const laptopModelHeader = appState.headers.find(h => {
          const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
          return norm === 'laptopmodel' || norm === 'model' || norm === 'itemdescription' || norm === 'macbookmodel';
        });
        if (laptopModelHeader) matchedHeader = laptopModelHeader;
      } else if (normPlaceholder === 'laptopmodel') {
        const desktopModelHeader = appState.headers.find(h => {
          const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
          return norm === 'desktopmodel' || norm === 'desktop' || norm === 'model' || norm === 'itemdescription' || norm === 'macbookmodel';
        });
        if (desktopModelHeader) matchedHeader = desktopModelHeader;
      } else if (normPlaceholder === 'macbookmodel') {
        const laptopModelHeader = appState.headers.find(h => {
          const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
          return norm === 'laptopmodel' || norm === 'model' || norm === 'itemdescription' || norm === 'desktopmodel';
        });
        if (laptopModelHeader) matchedHeader = laptopModelHeader;
      } else if (normPlaceholder === 'cubiclenumber') {
        const deskHeader = appState.headers.find(h => {
          const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
          return norm === 'deskno' || norm === 'desk' || norm === 'desknumber';
        });
        if (deskHeader) {
          matchedHeader = deskHeader;
        } else {
          const dockingHeader = appState.headers.find(h => {
            const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
            return norm === 'docking';
          });
          if (dockingHeader) matchedHeader = dockingHeader;
        }
      } else if (normPlaceholder === 'poweradapter') {
        const adapterAliases = ['poweradapter', 'poweradapterserial', 'poweradaptertag', 'adapterserial', 'adaptertag', 'adapter', 'charger', 'acadapter'];
        for (const alias of adapterAliases) {
          const found = appState.headers.find(h => {
            const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
            return norm === alias || norm.includes(alias);
          });
          if (found) {
            matchedHeader = found;
            break;
          }
        }
      }
    }
    
    if (matchedHeader) {
      appState.mapping[placeholder] = matchedHeader;
    }
  });
  
  updateMappingUI();
}

function checkMappingStatus() {
  if (appState.placeholders.length === 0) {
    elements.unmappedBadge.style.display = 'none';
    return;
  }
  
  let unmappedCount = 0;
  appState.placeholders.forEach(p => {
    if (!appState.mapping[p]) {
      unmappedCount++;
    }
  });
  
  if (unmappedCount > 0 && appState.rows.length > 0) {
    elements.unmappedBadge.style.display = 'inline-block';
    elements.unmappedBadge.textContent = unmappedCount;
  } else {
    elements.unmappedBadge.style.display = 'none';
  }
}

// Live Document Render & Preview
function getFormattedTodayDate() {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

function renderDocumentHTML(recordIndex) {
  if (appState.rows.length === 0 || recordIndex >= appState.rows.length) {
    return null;
  }
  
  const record = appState.rows[recordIndex];
  let renderedText = appState.template;
  
  // Check if replacement details (collected & returned) option is checked
  const includeCollectedChk = document.getElementById('chk-include-collected');
  const includeCollected = includeCollectedChk ? includeCollectedChk.checked : true;
  const hasCollected = includeCollected ? 'table-row' : 'none';
  renderedText = renderedText.replace(/\[\[Has_Collected\]\]/g, hasCollected);
  
  const includeReturnedChk = document.getElementById('chk-include-returned');
  const includeReturned = includeReturnedChk ? includeReturnedChk.checked : true;
  const hasReturned = includeReturned ? 'table-row' : 'none';
  renderedText = renderedText.replace(/\[\[Has_Returned\]\]/g, hasReturned);
  
  // Replace all occurrences of placeholders
  appState.placeholders.forEach(placeholder => {
    const normPlaceholder = placeholder.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
    let value = '';
    
    if (normPlaceholder === 'today') {
      value = getFormattedTodayDate();
    } else {
      const mappedHeader = appState.mapping[placeholder];
      value = mappedHeader !== undefined && record[mappedHeader] !== undefined ? String(record[mappedHeader]).trim() : '';
      
      // Clear generic "desktop", "laptop", or "macbook" values to avoid repetition in labels
      if (normPlaceholder === 'desktopmodel' && (value.toLowerCase() === 'desktop' || value.toLowerCase() === 'desktop model')) {
        value = '';
      }
      if (normPlaceholder === 'laptopmodel' && (value.toLowerCase() === 'laptop' || value.toLowerCase() === 'laptop model')) {
        value = '';
      }
      if (normPlaceholder === 'macbookmodel' && (value.toLowerCase() === 'macbook' || value.toLowerCase() === 'mac book' || value.toLowerCase() === 'macbook model')) {
        value = '';
      }
      
      // Fallback for empty date fields to Today's Date (DD/MM/YYYY format)
      if (value === '' && (normPlaceholder.includes('date') || normPlaceholder === 'day')) {
        value = getFormattedTodayDate();
      }
    }
    
    if (value === '') {
      value = appState.rows.length > 0 ? '' : `[${placeholder}]`;
    }
    
    // Regex escape function to safely replace values
    const escapedPlaceholder = placeholder.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`\\{\\{\\s*${escapedPlaceholder}\\s*\\}\\}`, 'g');
    renderedText = renderedText.replace(regex, value);
  });
  
  // Apply electronic signature stamp if marked as e-signed
  if (record.__esignStatus === 'signed') {
    const signerEmail = record.__esignEmail || getEmployeeEmailFromRecord(record) || '';
    const signedAt = record.__esignTimestamp || getFormattedTodayDate();
    const stampHtml = `<p style="margin: 0; font-size: 0.72rem; color: #15803d; font-weight: 700;">&#10004; Electronically Signed (${escapeHtml(signerEmail)})</p><p style="margin: 0.15rem 0 0 0; font-size: 0.68rem; color: #444;">Timestamp: ${escapeHtml(signedAt)}</p><p style="margin-top: 0.2rem;"><strong>Employee Signature</strong></p>`;
    renderedText = renderedText.replace(/<p>_____________________________________<\/p>\s*<p><strong>Employee Signature<\/strong><\/p>/i, stampHtml);
  }

  // Convert Markdown to HTML
  if (window.marked && window.marked.parse) {
    return window.marked.parse(renderedText);
  }
  
  // Fallback direct text/HTML
  return renderedText.replace(/\n/g, '<br>');
}

function updatePreview() {
  const container = elements.agreementPreviewSheet.parentElement;
  
  // Remove any previously rendered dynamic sheets
  container.querySelectorAll('.dynamic-sheet').forEach(sheet => sheet.remove());
  
  if (appState.rows.length === 0) {
    elements.agreementPreviewSheet.style.display = 'block';
    elements.agreementPreviewSheet.innerHTML = `
      <div class="empty-preview-msg">
        <i data-lucide="file-text" class="large-icon"></i>
        <h3>No Preview Generated Yet</h3>
        <p>Load some data in Step 2 to generate live dynamic document previews here.</p>
      </div>
    `;
    initLucide();
    return;
  }
  
  // Hide the default placeholder sheet
  elements.agreementPreviewSheet.style.display = 'none';
  
  const html = renderDocumentHTML(appState.currentPreviewIndex);
  if (html) {
    // Split on page-break tag
    const pages = html.split(/<div class="page-break"><\/div>|<hr class="page-break">/i);
    
    pages.forEach((pageHtml, index) => {
      const sheet = document.createElement('div');
      sheet.className = 'document-sheet dynamic-sheet';
      sheet.innerHTML = pageHtml;
      
      // Page numbering decoration
      const pageIndicator = document.createElement('div');
      pageIndicator.style.position = 'absolute';
      pageIndicator.style.bottom = '1.5rem';
      pageIndicator.style.right = '2.25rem';
      pageIndicator.style.fontSize = '0.65rem';
      pageIndicator.style.color = '#777';
      pageIndicator.textContent = `Page ${index + 1} of ${pages.length}`;
      sheet.appendChild(pageIndicator);
      
      container.appendChild(sheet);
    });
  }
}

// Action Button Functions
function navigatePreview(direction) {
  if (appState.rows.length === 0) return;
  
  if (direction === 'prev') {
    appState.currentPreviewIndex = (appState.currentPreviewIndex - 1 + appState.rows.length) % appState.rows.length;
  } else {
    appState.currentPreviewIndex = (appState.currentPreviewIndex + 1) % appState.rows.length;
  }
  
  elements.currentRecordNum.textContent = appState.currentPreviewIndex + 1;
  updatePreview();
  syncReplacementInputs();
  
  // If edit tab is active, refresh the form fields
  const editTab = document.getElementById('edit-tab');
  if (editTab && editTab.classList.contains('active')) {
    renderManualEditForm();
  }
}

// Single Export / Print Functions
function printCurrentRecord() {
  if (appState.rows.length === 0) return;
  
  const html = renderDocumentHTML(appState.currentPreviewIndex);
  if (!html) return;
  
  // Split on page-break tag to make individual physical pages
  const pages = html.split(/<div class="page-break"><\/div>|<hr class="page-break">/i);
  let combinedHTML = '';
  pages.forEach((pageHtml) => {
    combinedHTML += `<div class="print-page">${pageHtml}</div>`;
  });
  
  elements.printAllContainer.innerHTML = combinedHTML;
  window.print();
}

function downloadCurrentRecordMarkdown() {
  if (appState.rows.length === 0) return;
  
  const record = appState.rows[appState.currentPreviewIndex];
  let renderedText = appState.template;
  
  // Replace Has_Collected and Has_Returned
  const includeCollectedChk = document.getElementById('chk-include-collected');
  const includeCollected = includeCollectedChk ? includeCollectedChk.checked : true;
  const hasCollected = includeCollected ? 'table-row' : 'none';
  renderedText = renderedText.replace(/\[\[Has_Collected\]\]/g, hasCollected);
  
  const includeReturnedChk = document.getElementById('chk-include-returned');
  const includeReturned = includeReturnedChk ? includeReturnedChk.checked : true;
  const hasReturned = includeReturned ? 'table-row' : 'none';
  renderedText = renderedText.replace(/\[\[Has_Returned\]\]/g, hasReturned);
  
  appState.placeholders.forEach(placeholder => {
    const mappedHeader = appState.mapping[placeholder];
    const value = mappedHeader !== undefined && record[mappedHeader] !== undefined ? record[mappedHeader] : `[${placeholder}]`;
    const escapedPlaceholder = placeholder.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`\\{\\{\\s*${escapedPlaceholder}\\s*\\}\\}`, 'g');
    renderedText = renderedText.replace(regex, value);
  });
  
  // Deduce file name
  const empNameHeader = appState.mapping['Employee_Name'] || appState.mapping['Employee Name'] || appState.headers[0];
  const empName = record[empNameHeader] ? record[empNameHeader].replace(/[^a-zA-Z0-9]/g, '_') : 'Agreement';
  const fileName = `IT_Asset_Agreement_${empName}_${appState.currentPreviewIndex + 1}.md`;
  
  downloadFile(renderedText, fileName, 'text/markdown');
}

function downloadFile(content, fileName, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

// Bulk Exports
function printAllRecords() {
  if (appState.rows.length === 0) return;
  
  let combinedHTML = '';
  for (let i = 0; i < appState.rows.length; i++) {
    const html = renderDocumentHTML(i);
    if (html) {
      const pages = html.split(/<div class="page-break"><\/div>|<hr class="page-break">/i);
      pages.forEach((pageHtml) => {
        combinedHTML += `<div class="print-page">${pageHtml}</div>`;
      });
    }
  }
  
  elements.printAllContainer.innerHTML = combinedHTML;
  window.print();
}

function downloadAllRecordsZip() {
  if (appState.rows.length === 0) return;
  if (!window.JSZip) {
    alert("ZIP utility is not loaded yet. Check internet connection.");
    return;
  }
  
  const zip = new JSZip();
  const empNameHeader = appState.mapping['Employee_Name'] || appState.mapping['Employee Name'] || appState.headers[0];
  
  for (let i = 0; i < appState.rows.length; i++) {
    const record = appState.rows[i];
    let renderedText = appState.template;
    
    // Replace Has_Collected and Has_Returned
    const includeCollectedChk = document.getElementById('chk-include-collected');
    const includeCollected = includeCollectedChk ? includeCollectedChk.checked : true;
    const hasCollected = includeCollected ? 'table-row' : 'none';
    renderedText = renderedText.replace(/\[\[Has_Collected\]\]/g, hasCollected);
    
    const includeReturnedChk = document.getElementById('chk-include-returned');
    const includeReturned = includeReturnedChk ? includeReturnedChk.checked : true;
    const hasReturned = includeReturned ? 'table-row' : 'none';
    renderedText = renderedText.replace(/\[\[Has_Returned\]\]/g, hasReturned);
    
    appState.placeholders.forEach(placeholder => {
      const mappedHeader = appState.mapping[placeholder];
      const value = mappedHeader !== undefined && record[mappedHeader] !== undefined ? record[mappedHeader] : `[${placeholder}]`;
      const escapedPlaceholder = placeholder.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const regex = new RegExp(`\\{\\{\\s*${escapedPlaceholder}\\s*\\}\\}`, 'g');
      renderedText = renderedText.replace(regex, value);
    });
    
    const empNameRaw = record[empNameHeader] || `Record_${i + 1}`;
    const empName = empNameRaw.replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `Agreement_${empName}.md`;
    
    zip.file(fileName, renderedText);
  }
  
  zip.generateAsync({type: 'blob'}).then(function(content) {
    downloadFile(content, 'IT_Asset_Agreements_All.zip', 'application/zip');
  }).catch(err => {
    alert("Error creating ZIP archive: " + err.message);
  });
}

// Reset State
function clearData() {
  if (confirm("Are you sure you want to clear all loaded data?")) {
    handleDataParsed([], []);
    elements.pasteDataInput.value = '';
  }
}

// Manual Record Editing & Form Sinking
function renderManualEditForm() {
  const container = elements.editRecordFormContainer;
  
  // Clear container except empty state if we need it
  container.innerHTML = '';
  
  if (appState.rows.length === 0) {
    // Show empty state
    container.appendChild(elements.editEmptyState);
    elements.editEmptyState.style.display = 'flex';
    elements.btnDeleteRecord.disabled = true;
    elements.btnAddRecord.disabled = true;
    return;
  }
  
  // Hide empty state
  elements.editEmptyState.style.display = 'none';
  elements.btnDeleteRecord.disabled = false;
  elements.btnAddRecord.disabled = false;
  
  const record = appState.rows[appState.currentPreviewIndex];
  
  // Create edit fields for each header in appState.headers
  appState.headers.forEach(header => {
    const formGroup = document.createElement('div');
    formGroup.className = 'form-group';
    
    const label = document.createElement('label');
    label.className = 'form-label';
    label.textContent = header;
    
    const normHeader = header.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
    const isLaptopModelField = appState.assetType === 'laptop' && (normHeader === 'laptopmodel' || normHeader === 'replacementlaptopmodel' || normHeader === 'returnedlaptopmodel');

    if (isLaptopModelField) {
      const currentVal = (record[header] || '').trim();
      const pairWrap = document.createElement('div');
      pairWrap.className = 'laptop-model-pair';

      const makeSelect = document.createElement('select');
      makeSelect.className = 'form-select';
      makeSelect.innerHTML = '<option value="">-- Select Make --</option>' +
        Object.keys(LAPTOP_MAKES_AND_MODELS).map(m => `<option value="${m}">${m}</option>`).join('');

      const modelSelect = document.createElement('select');
      modelSelect.className = 'form-select';

      const customInput = document.createElement('input');
      customInput.type = 'text';
      customInput.className = 'form-input';
      customInput.placeholder = `Enter custom ${header}`;
      customInput.style.marginTop = '0.45rem';
      customInput.style.display = 'none';

      // Detect initial make from currentVal
      let detectedMake = '';
      for (const [make, models] of Object.entries(LAPTOP_MAKES_AND_MODELS)) {
        if (models.includes(currentVal) || currentVal.toLowerCase().includes(make.toLowerCase()) || (make === 'Lenovo' && currentVal.toLowerCase().includes('thinkpad'))) {
          detectedMake = make;
          break;
        }
      }
      makeSelect.value = detectedMake;

      const populateModelsForMake = (make, selectedVal) => {
        modelSelect.innerHTML = '<option value="">-- Select Model --</option>';
        const models = make && LAPTOP_MAKES_AND_MODELS[make]
          ? LAPTOP_MAKES_AND_MODELS[make]
          : Object.values(LAPTOP_MAKES_AND_MODELS).flat();

        models.forEach(m => {
          const opt = document.createElement('option');
          opt.value = m;
          opt.textContent = m;
          modelSelect.appendChild(opt);
        });

        const customOpt = document.createElement('option');
        customOpt.value = '__custom__';
        customOpt.textContent = 'Other / Custom Model...';
        modelSelect.appendChild(customOpt);

        if (selectedVal && models.includes(selectedVal)) {
          modelSelect.value = selectedVal;
          customInput.style.display = 'none';
        } else if (selectedVal) {
          modelSelect.value = '__custom__';
          customInput.value = selectedVal;
          customInput.style.display = 'block';
        } else {
          modelSelect.value = '';
          customInput.style.display = 'none';
        }
      };

      const commitModelValue = (val) => {
        record[header] = val;
        updatePreview();
        updateDataTablePreviewCell(header, val);
        syncReplacementInputs();
      };

      populateModelsForMake(detectedMake, currentVal);

      makeSelect.addEventListener('change', () => {
        const chosenMake = makeSelect.value;
        populateModelsForMake(chosenMake, '');
        const models = chosenMake ? LAPTOP_MAKES_AND_MODELS[chosenMake] : [];
        if (models.length === 1) {
          modelSelect.value = models[0];
          commitModelValue(models[0]);
        } else {
          commitModelValue('');
        }
      });

      modelSelect.addEventListener('change', () => {
        if (modelSelect.value === '__custom__') {
          customInput.style.display = 'block';
          customInput.focus();
          commitModelValue(customInput.value);
        } else {
          customInput.style.display = 'none';
          commitModelValue(modelSelect.value);
        }
      });

      customInput.addEventListener('input', (e) => {
        commitModelValue(e.target.value);
      });

      pairWrap.appendChild(makeSelect);
      pairWrap.appendChild(modelSelect);
      formGroup.appendChild(label);
      formGroup.appendChild(pairWrap);
      formGroup.appendChild(customInput);
      container.appendChild(formGroup);
      return;
    }

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'form-input';
    input.value = record[header] || '';
    
    // Suggest placeholder hints
    if (header === "Replacement Laptop Model") {
      input.placeholder = "Enter Spare / Replacement Laptop Model (e.g. ThinkPad T14)";
    } else if (header === "Replacement Serial Number") {
      input.placeholder = "Enter Spare / Replacement Laptop Serial Number (e.g. PF64CYV4)";
    } else {
      input.placeholder = `Enter ${header}`;
    }
    
    // On input, save immediately to appState and update preview
    input.addEventListener('input', (e) => {
      record[header] = e.target.value;
      updatePreview();
      
      // Update data table row preview if it is displayed
      const tableRows = elements.dataTableBody.querySelectorAll('tr');
      if (tableRows.length > appState.currentPreviewIndex) {
        const rowEl = tableRows[appState.currentPreviewIndex];
        const cells = rowEl.querySelectorAll('td');
        const headerIndex = appState.headers.indexOf(header);
        if (headerIndex !== -1 && cells.length > headerIndex) {
          cells[headerIndex].textContent = e.target.value;
        }
      }
      
      // Sync replacement inputs on tab 2 if they are modified
      syncReplacementInputs();
    });
    
    formGroup.appendChild(label);
    formGroup.appendChild(input);
    container.appendChild(formGroup);
  });
}

function addNewRecord() {
  // Determine headers if none are loaded
  if (appState.headers.length === 0) {
    appState.headers = [...getFrozenHeaders()];
  }
  
  const newRow = {};
  appState.headers.forEach(h => {
    if (h === 'S.NO') {
      newRow[h] = String(appState.rows.length + 1);
    } else {
      newRow[h] = '';
    }
  });
  
  appState.rows.push(newRow);
  appState.currentPreviewIndex = appState.rows.length - 1;
  
  // Refresh UI
  syncDataState();
  renderManualEditForm();
  
  // Move to edit tab
  switchTab('edit-tab');
}

function deleteCurrentRecord() {
  if (appState.rows.length === 0) return;
  
  if (confirm(`Are you sure you want to delete Record ${appState.currentPreviewIndex + 1}?`)) {
    appState.rows.splice(appState.currentPreviewIndex, 1);
    
    // Re-index S.NO columns for subsequent rows if desired
    appState.rows.forEach((row, index) => {
      if (row['S.NO'] !== undefined && !isNaN(row['S.NO'])) {
        row['S.NO'] = String(index + 1);
      }
    });
    
    // Adjust current preview index
    if (appState.currentPreviewIndex >= appState.rows.length) {
      appState.currentPreviewIndex = Math.max(0, appState.rows.length - 1);
    }
    
    // Refresh UI
    syncDataState();
    renderManualEditForm();
  }
}

function startManualEntry() {
  appState.headers = [...getFrozenHeaders()];
  appState.rows = [];
  addNewRecord();
}

function syncDataState() {
  elements.statRecordsCount.textContent = appState.rows.length;
  elements.dataCountBadge.textContent = appState.rows.length;
  elements.dataCountBadge.style.display = appState.rows.length > 0 ? 'inline-block' : 'none';
  elements.bulkCountIndicator.textContent = appState.rows.length;
  
  // Reset preview indicators
  const hasData = appState.rows.length > 0;
  elements.btnPrintCurrent.disabled = !hasData;
  elements.btnDownloadMdCurrent.disabled = !hasData;
  if (elements.btnEsignCurrent) elements.btnEsignCurrent.disabled = !hasData;
  elements.btnPrintAll.disabled = !hasData;
  elements.btnZipAll.disabled = !hasData;
  if (elements.btnEsignAll) elements.btnEsignAll.disabled = !hasData;
  
  if (hasData) {
    elements.previewPagination.style.display = 'flex';
    elements.totalRecordsNum.textContent = appState.rows.length;
    elements.currentRecordNum.textContent = appState.currentPreviewIndex + 1;
    elements.dataPreviewSection.style.display = 'block';
    elements.parsedCountIndicator.textContent = appState.rows.length;
  } else {
    elements.previewPagination.style.display = 'none';
    elements.dataPreviewSection.style.display = 'none';
    elements.parsedCountIndicator.textContent = '0';
  }
  
  renderDataTable();
  autoMapColumns();
  updatePreview();
  checkMappingStatus();
  syncReplacementInputs();
}

// Event Listeners Registration
function registerEvents() {
  // Tabs switcher
  elements.btnTabTemplate.addEventListener('click', () => switchTab('template-tab'));
  elements.btnTabData.addEventListener('click', () => switchTab('data-tab'));
  elements.btnTabMapping.addEventListener('click', () => switchTab('mapping-tab'));
  elements.btnTabEdit.addEventListener('click', () => switchTab('edit-tab'));
  
  // Manual Editing Events
  elements.btnAddRecord.addEventListener('click', addNewRecord);
  elements.btnDeleteRecord.addEventListener('click', deleteCurrentRecord);
  elements.btnStartManual.addEventListener('click', startManualEntry);
  
  // Theme Toggles
  elements.darkThemeBtn.addEventListener('click', () => setTheme('dark'));
  elements.lightThemeBtn.addEventListener('click', () => setTheme('light'));
  
  // Template editing
  elements.templateEditor.addEventListener('input', parseTemplatePlaceholders);
  if (elements.assetTypeSelect) {
    elements.assetTypeSelect.addEventListener('change', (e) => {
      appState.assetType = e.target.value;
      
      // Load existing or default template for this asset type
      if (appState.assetType === 'laptop') {
        if (!appState.laptopTemplate) {
          appState.laptopTemplate = DEFAULT_TEMPLATE;
        }
        appState.template = appState.laptopTemplate;
      } else if (appState.assetType === 'desktop') {
        if (!appState.desktopTemplate) {
          appState.desktopTemplate = DEFAULT_DESKTOP_TEMPLATE;
        }
        appState.template = appState.desktopTemplate;
      } else if (appState.assetType === 'macbook') {
        if (!appState.macbookTemplate) {
          appState.macbookTemplate = DEFAULT_MACBOOK_TEMPLATE;
        }
        appState.template = appState.macbookTemplate;
      }
      
      elements.templateEditor.value = appState.template;
      parseTemplatePlaceholders();
    });
  }
  elements.btnUploadTemplate.addEventListener('click', () => elements.templateFileInput.click());
  elements.templateFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      processTemplateFile(e.target.files[0]);
    }
  });
  elements.btnResetTemplate.addEventListener('click', () => {
    if (confirm(`Reset current ${appState.assetType} template back to standard default? Your edits will be lost.`)) {
      loadDefaultTemplate();
    }
  });
  
  // Copy-paste parsing
  elements.btnParsePaste.addEventListener('click', parsePastedTSV);
  elements.btnLoadSampleData.addEventListener('click', () => {
    const headers = Object.keys(SAMPLE_DATA[0]);
    handleDataParsed(headers, SAMPLE_DATA);
    switchTab('mapping-tab');
  });
  elements.btnClearData.addEventListener('click', clearData);
  
  // Excel File Drops
  elements.excelDropzone.addEventListener('click', () => elements.excelFileInput.click());
  elements.excelFileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      processExcelFile(e.target.files[0]);
    }
  });
  
  elements.excelDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    elements.excelDropzone.classList.add('dragover');
  });
  
  elements.excelDropzone.addEventListener('dragleave', () => {
    elements.excelDropzone.classList.remove('dragover');
  });
  
  elements.excelDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    elements.excelDropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      processExcelFile(e.dataTransfer.files[0]);
    }
  });
  
  // Auto mapping
  elements.btnAutoMap.addEventListener('click', autoMapColumns);
  
  // Previews Pagination
  elements.btnPrevPreview.addEventListener('click', () => navigatePreview('prev'));
  elements.btnNextPreview.addEventListener('click', () => navigatePreview('next'));
  
  // Export Click Events
  elements.btnPrintCurrent.addEventListener('click', printCurrentRecord);
  elements.btnDownloadMdCurrent.addEventListener('click', downloadCurrentRecordMarkdown);
  if (elements.btnEsignCurrent) {
    elements.btnEsignCurrent.addEventListener('click', () => openESignModal(false));
  }
  elements.btnPrintAll.addEventListener('click', printAllRecords);
  elements.btnZipAll.addEventListener('click', downloadAllRecordsZip);
  if (elements.btnEsignAll) {
    elements.btnEsignAll.addEventListener('click', () => openESignModal(true));
  }
  registerESignEvents();
  
  // Toggle replacement laptop (collected / returned) options
  const chkIncludeCollected = document.getElementById('chk-include-collected');
  if (chkIncludeCollected) {
    chkIncludeCollected.addEventListener('change', updatePreview);
  }
  const chkIncludeReturned = document.getElementById('chk-include-returned');
  if (chkIncludeReturned) {
    chkIncludeReturned.addEventListener('change', updatePreview);
  }
  
  // Collected / Replacement inputs sync to active record
  const repModelInput = document.getElementById('replacement-model-input');
  const repSerialInput = document.getElementById('replacement-serial-input');
  
  if (repModelInput) {
    repModelInput.addEventListener('input', (e) => {
      ensureActiveRecord();
      const record = appState.rows[appState.currentPreviewIndex];
      const modelHeader = findHeaderWithAliases(ALIASES_COLLECTED_MODEL, 'Replacement Laptop Model', 'collected_model');
      record[modelHeader] = e.target.value;
      updatePreview();
      
      // Update manual edit form if open on tab 4
      const editInputs = document.querySelectorAll('#edit-record-form-container input');
      editInputs.forEach(input => {
        const label = input.previousElementSibling;
        if (label && label.textContent === modelHeader) {
          input.value = e.target.value;
        }
      });
      
      updateDataTablePreviewCell(modelHeader, e.target.value);
    });
  }
  
  if (repSerialInput) {
    repSerialInput.addEventListener('input', (e) => {
      ensureActiveRecord();
      const record = appState.rows[appState.currentPreviewIndex];
      const serialHeader = findHeaderWithAliases(ALIASES_COLLECTED_SERIAL, 'Replacement Serial Number', 'collected_serial');
      record[serialHeader] = e.target.value;
      updatePreview();
      
      // Update manual edit form if open on tab 4
      const editInputs = document.querySelectorAll('#edit-record-form-container input');
      editInputs.forEach(input => {
        const label = input.previousElementSibling;
        if (label && label.textContent === serialHeader) {
          input.value = e.target.value;
        }
      });
      
      updateDataTablePreviewCell(serialHeader, e.target.value);
    });
  }

  // Returned Laptop inputs sync to active record
  const retModelInput = document.getElementById('returned-model-input');
  const retSerialInput = document.getElementById('returned-serial-input');
  
  if (retModelInput) {
    retModelInput.addEventListener('input', (e) => {
      ensureActiveRecord();
      const record = appState.rows[appState.currentPreviewIndex];
      const modelHeader = findHeaderWithAliases(ALIASES_RETURNED_MODEL, 'Returned Laptop Model', 'returned_model');
      record[modelHeader] = e.target.value;
      updatePreview();
      
      // Update manual edit form if open on tab 4
      const editInputs = document.querySelectorAll('#edit-record-form-container input');
      editInputs.forEach(input => {
        const label = input.previousElementSibling;
        if (label && label.textContent === modelHeader) {
          input.value = e.target.value;
        }
      });
      
      updateDataTablePreviewCell(modelHeader, e.target.value);
    });
  }
  
  if (retSerialInput) {
    retSerialInput.addEventListener('input', (e) => {
      ensureActiveRecord();
      const record = appState.rows[appState.currentPreviewIndex];
      const serialHeader = findHeaderWithAliases(ALIASES_RETURNED_SERIAL, 'Returned Laptop Serial Number', 'returned_serial');
      record[serialHeader] = e.target.value;
      updatePreview();
      
      // Update manual edit form if open on tab 4
      const editInputs = document.querySelectorAll('#edit-record-form-container input');
      editInputs.forEach(input => {
        const label = input.previousElementSibling;
        if (label && label.textContent === serialHeader) {
          input.value = e.target.value;
        }
      });
      
      updateDataTablePreviewCell(serialHeader, e.target.value);
    });
  }
}

function syncReplacementInputs() {
  const modelInput = document.getElementById('replacement-model-input');
  const serialInput = document.getElementById('replacement-serial-input');
  const retModelInput = document.getElementById('returned-model-input');
  const retSerialInput = document.getElementById('returned-serial-input');
  const disabledNote = document.getElementById('replacement-disabled-note');
  
  if (!modelInput || !serialInput || !retModelInput || !retSerialInput) return;
  
  // They are ALWAYS enabled!
  modelInput.disabled = false;
  serialInput.disabled = false;
  retModelInput.disabled = false;
  retSerialInput.disabled = false;
  if (disabledNote) disabledNote.style.display = 'none';
  
  if (appState.rows.length > 0) {
    const record = appState.rows[appState.currentPreviewIndex];
    const modelHeader = findHeaderWithAliases(ALIASES_COLLECTED_MODEL, 'Replacement Laptop Model', 'collected_model');
    const serialHeader = findHeaderWithAliases(ALIASES_COLLECTED_SERIAL, 'Replacement Serial Number', 'collected_serial');
    const retModelHeader = findHeaderWithAliases(ALIASES_RETURNED_MODEL, 'Returned Laptop Model', 'returned_model');
    const retSerialHeader = findHeaderWithAliases(ALIASES_RETURNED_SERIAL, 'Returned Laptop Serial Number', 'returned_serial');
    
    modelInput.value = record[modelHeader] || '';
    serialInput.value = record[serialHeader] || '';
    retModelInput.value = record[retModelHeader] || '';
    retSerialInput.value = record[retSerialHeader] || '';
  } else {
    modelInput.value = '';
    serialInput.value = '';
    retModelInput.value = '';
    retSerialInput.value = '';
  }
}

function updateDataTablePreviewCell(header, value) {
  const tableRows = elements.dataTableBody.querySelectorAll('tr');
  if (tableRows.length > appState.currentPreviewIndex) {
    const rowEl = tableRows[appState.currentPreviewIndex];
    const cells = rowEl.querySelectorAll('td');
    const headerIndex = appState.headers.indexOf(header);
    if (headerIndex !== -1 && cells.length > headerIndex) {
      cells[headerIndex].textContent = value;
    }
  }
}

function ensureActiveRecord() {
  if (appState.rows.length === 0) {
    appState.headers = [...getFrozenHeaders()];
    const newRow = {};
    appState.headers.forEach(h => {
      if (h === 'S.NO') {
        newRow[h] = '1';
      } else {
        newRow[h] = '';
      }
    });
    appState.rows.push(newRow);
    appState.currentPreviewIndex = 0;
    
    syncDataState();
  }
}

// ==========================================================================
// E-Signature Email Automation (employeenumber@ups.com)
// ==========================================================================

const ESIGN_WEBHOOK_STORAGE_KEY = 'assetfill_esign_webhook_url';
const ESIGN_TSG_EMAIL_STORAGE_KEY = 'assetfill_esign_tsg_email';
let esignBulkMode = false;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getFieldValueByAliases(record, placeholderNames, headerAliases) {
  for (const pName of placeholderNames) {
    const mapped = appState.mapping[pName];
    if (mapped && record[mapped] !== undefined && String(record[mapped]).trim() !== '') {
      return String(record[mapped]).trim();
    }
  }
  for (const h of appState.headers) {
    const norm = h.replace(/[\s_\-\/\\()]/g, '').toLowerCase();
    if (headerAliases.includes(norm) && record[h] !== undefined && String(record[h]).trim() !== '') {
      return String(record[h]).trim();
    }
  }
  return '';
}

function getEmployeeNumberFromRecord(record) {
  return getFieldValueByAliases(
    record,
    ['Employee_ID', 'Employee_Number', 'Emp_ID', 'Employee_No'],
    ['employeeid', 'employeenumber', 'empid', 'employeeno', 'empno', 'emplid']
  );
}

function getEmployeeNameFromRecord(record) {
  return getFieldValueByAliases(
    record,
    ['User_Name', 'Employee_Name', 'Name'],
    ['username', 'employeename', 'name', 'fullname']
  );
}

function getEmployeeEmailFromRecord(record) {
  const empNum = getEmployeeNumberFromRecord(record);
  if (!empNum) return '';
  const cleaned = empNum.replace(/\s+/g, '');
  return cleaned.includes('@') ? cleaned : `${cleaned}@ups.com`;
}

function encodeESignToken(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeESignToken(token) {
  let b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

function buildESignLink(record, recordIndex) {
  const empNum = getEmployeeNumberFromRecord(record);
  const empName = getEmployeeNameFromRecord(record);
  const email = getEmployeeEmailFromRecord(record);
  const tsgEmail = (localStorage.getItem(ESIGN_TSG_EMAIL_STORAGE_KEY) || '').trim();
  const webhookUrl = (localStorage.getItem(ESIGN_WEBHOOK_STORAGE_KEY) || '').trim();
  const compactData = {
    t: appState.assetType || 'laptop',
    u: empName,
    id: empNum,
    em: email,
    ad: getFieldValueByAliases(record, ['AD_ID'], ['adid']),
    dp: getFieldValueByAliases(record, ['Dept'], ['dept', 'department']),
    mg: getFieldValueByAliases(record, ['Manager'], ['manager']),
    dt: getFieldValueByAliases(record, ['H_O_Date'], ['hodate', 'handoverdate', 'date']) || getFormattedTodayDate(),
    md: getFieldValueByAliases(record, ['Laptop_Model', 'Desktop_Model', 'MacBook_Model'], ['laptopmodel', 'desktopmodel', 'macbookmodel', 'model']),
    sn: getFieldValueByAliases(record, ['Serial_Number'], ['serialnumber', 'serialno', 'serial']),
    pc: getFieldValueByAliases(record, ['PC_Name'], ['pcname', 'hostname']),
    pa: getFieldValueByAliases(record, ['Power_Adapter'], ['poweradapter', 'poweradapterserial', 'poweradaptertag', 'adapter']),
    ms: getFieldValueByAliases(record, ['Mouse'], ['mouse']),
    hs: getFieldValueByAliases(record, ['Headset'], ['headset']),
    dk: getFieldValueByAliases(record, ['Docking'], ['docking'])
  };
  if (tsgEmail) compactData.tsg = tsgEmail;
  if (webhookUrl) compactData.wh = webhookUrl;
  if (record.__esignStatus === 'signed') {
    compactData.sb = record.__esignEmail || '';
    compactData.sa = record.__esignTimestamp || '';
  }
  const baseUrl = window.location.href.split('#')[0].split('?')[0];
  return `${baseUrl}#esign=${encodeESignToken(compactData)}`;
}

function encodeTextToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return btoa(binary);
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read attachment file.'));
    reader.readAsDataURL(file);
  });
}

function buildStandaloneAgreementHtml(recordIndex) {
  const record = appState.rows[recordIndex];
  const empName = getEmployeeNameFromRecord(record) || 'Agreement';
  const safeName = empName.replace(/[^a-z0-9_-]+/gi, '_');
  const htmlContent = renderDocumentHTML(recordIndex) || '';
  const fullHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>IT Asset Agreement - ${escapeHtml(empName)}</title><style>body{font-family:Arial,sans-serif;max-width:820px;margin:2rem auto;padding:1.5rem;color:#111;background:#fff;}</style></head><body>${htmlContent}</body></html>`;
  return {
    filename: `IT_Asset_Agreement_${safeName}.html`,
    contentType: 'text/html',
    fullHtml,
    contentBase64: encodeTextToBase64(fullHtml)
  };
}

async function buildStandaloneAgreementPdf(recordIndex) {
  const record = appState.rows[recordIndex];
  const empName = getEmployeeNameFromRecord(record) || 'Agreement';
  const safeName = empName.replace(/[^a-z0-9_-]+/gi, '_');
  const htmlContent = renderDocumentHTML(recordIndex) || '';

  if (!window.html2pdf) {
    const doc = buildStandaloneAgreementHtml(recordIndex);
    return {
      filename: doc.filename,
      contentType: doc.contentType,
      blob: new Blob([doc.fullHtml], { type: 'text/html;charset=utf-8' }),
      contentBase64: doc.contentBase64
    };
  }

  const wrapper = document.createElement('div');
  wrapper.className = 'document-sheet';
  wrapper.style.width = '680px';
  wrapper.style.maxWidth = '680px';
  wrapper.style.padding = '12px 18px';
  wrapper.style.boxSizing = 'border-box';
  wrapper.style.boxShadow = 'none';
  wrapper.style.borderRadius = '0';
  wrapper.style.background = '#ffffff';
  wrapper.style.color = '#111111';
  wrapper.style.fontFamily = 'Arial, Helvetica, sans-serif';
  wrapper.innerHTML = htmlContent.replace(/<div class="page-break"><\/div>|<hr class="page-break">/gi, '<div style="page-break-after: always;"></div>');

  // Ensure table cells in PDF wrap cleanly and use dark text
  wrapper.querySelectorAll('th, td').forEach(cell => {
    cell.style.whiteSpace = 'normal';
    cell.style.overflow = 'visible';
    cell.style.maxWidth = 'none';
    if (cell.tagName === 'TH') {
      cell.style.backgroundColor = '#f3f4f6';
      cell.style.color = '#111111';
    } else if (!cell.style.color) {
      cell.style.color = '#111111';
    }
  });

  const opt = {
    margin: [10, 10, 10, 10],
    filename: `IT_Asset_Agreement_${safeName}.pdf`,
    image: { type: 'jpeg', quality: 0.96 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
  };

  const pdfBlob = await window.html2pdf().set(opt).from(wrapper).outputPdf('blob');
  const contentBase64 = await readFileAsBase64(pdfBlob);

  return {
    filename: `IT_Asset_Agreement_${safeName}.pdf`,
    contentType: 'application/pdf',
    blob: pdfBlob,
    contentBase64
  };
}

async function triggerAgreementPdfDownload(recordIndex) {
  const doc = await buildStandaloneAgreementPdf(recordIndex);
  const url = URL.createObjectURL(doc.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = doc.filename;
  a.click();
  URL.revokeObjectURL(url);
  return doc.filename;
}

function buildESignEmailPayload(record, recordIndex) {
  const empNum = getEmployeeNumberFromRecord(record);
  const empName = getEmployeeNameFromRecord(record) || 'Employee';
  const email = getEmployeeEmailFromRecord(record);
  const assetModel = getFieldValueByAliases(record, ['Laptop_Model', 'Desktop_Model', 'MacBook_Model'], ['laptopmodel', 'desktopmodel', 'macbookmodel', 'model']);
  const serialNum = getFieldValueByAliases(record, ['Serial_Number'], ['serialnumber', 'serialno', 'serial']);
  const powerAdapter = getFieldValueByAliases(record, ['Power_Adapter'], ['poweradapter', 'poweradapterserial', 'poweradaptertag', 'adapter']);
  const pcName = getFieldValueByAliases(record, ['PC_Name'], ['pcname', 'hostname']);
  const hoDate = getFieldValueByAliases(record, ['H_O_Date'], ['hodate', 'handoverdate', 'date']) || getFormattedTodayDate();
  const esignLink = buildESignLink(record, recordIndex);

  const subject = `IT Asset Agreement E-Signature Required - ${empName}${empNum ? ` (${empNum})` : ''}`;
  const body = [
    `Hello ${empName},`,
    ``,
    `Please review and electronically sign your UPS IT Asset Agreement ("Receipt for Company Property") for the following assigned equipment:`,
    ``,
    `- Employee Name: ${empName}`,
    `- Employee Number: ${empNum || 'N/A'}`,
    `- Asset Model: ${assetModel || 'N/A'}`,
    `- Serial Number: ${serialNum || 'N/A'}`,
    `- Host / PC Name: ${pcName || 'N/A'}`,
    `- Power Adapter Tag: ${powerAdapter || 'N/A'}`,
    `- Handover Date: ${hoDate}`,
    ``,
    `Click the link below to view and sign your agreement:`,
    `${esignLink}`,
    ``,
    `Alternatively, you may reply "I AGREE AND E-SIGN" to this email to acknowledge receipt and compliance with UPS Information Use and Security Compliance (IUSC) policies.`,
    ``,
    `Thank you,`,
    `Technology Support Group (TSG)`
  ].join('\n');

  return {
    to: email,
    employeeNumber: empNum,
    employeeName: empName,
    assetModel,
    serialNumber: serialNum,
    powerAdapter,
    pcName,
    handoverDate: hoDate,
    esignLink,
    subject,
    body,
    agreementHtml: renderDocumentHTML(recordIndex) || '',
    timestamp: new Date().toISOString()
  };
}

function showESignFeedback(message, type) {
  const el = document.getElementById('esign-feedback');
  if (!el) return;
  el.textContent = message;
  el.className = `esign-feedback ${type || 'success'}`;
  el.style.display = 'block';
}

function updateESignStatusBadge(record) {
  const badge = document.getElementById('esign-status-badge');
  if (!badge) return;
  if (record && record.__esignStatus === 'signed') {
    badge.textContent = `E-Signed (${record.__esignTimestamp || ''})`;
    badge.className = 'esign-status-pill signed';
  } else if (record && record.__esignStatus === 'sent') {
    badge.textContent = `Sent to ${record.__esignEmail || ''}`;
    badge.className = 'esign-status-pill sent';
  } else {
    badge.textContent = 'Not Sent';
    badge.className = 'esign-status-pill';
  }
}

function openESignModal(isBulk) {
  if (appState.rows.length === 0) return;
  esignBulkMode = !!isBulk;

  const modal = document.getElementById('esign-modal');
  const titleEl = document.getElementById('esign-modal-title');
  const singleFields = document.getElementById('esign-single-fields');
  const empNameEl = document.getElementById('esign-emp-name');
  const empIdEl = document.getElementById('esign-emp-id');
  const linkInput = document.getElementById('esign-link-input');
  const emailInput = document.getElementById('esign-recipient-email');
  const subjectInput = document.getElementById('esign-email-subject');
  const bodyInput = document.getElementById('esign-email-body');
  const webhookInput = document.getElementById('esign-webhook-url');
  const tsgEmailInput = document.getElementById('esign-tsg-email');
  const markBtn = document.getElementById('btn-mark-esigned');
  const mailtoBtn = document.getElementById('btn-trigger-mailto');
  const feedback = document.getElementById('esign-feedback');

  if (feedback) feedback.style.display = 'none';
  if (webhookInput) {
    webhookInput.value = localStorage.getItem(ESIGN_WEBHOOK_STORAGE_KEY) || '';
  }
  if (tsgEmailInput) {
    tsgEmailInput.value = localStorage.getItem(ESIGN_TSG_EMAIL_STORAGE_KEY) || '';
  }

  if (esignBulkMode) {
    titleEl.textContent = `Bulk E-Signature Dispatch (${appState.rows.length} Records)`;
    singleFields.style.display = 'none';
    if (markBtn) markBtn.style.display = 'none';
    if (mailtoBtn) mailtoBtn.style.display = 'none';

    const validCount = appState.rows.filter(r => getEmployeeEmailFromRecord(r)).length;
    empNameEl.textContent = `${appState.rows.length} records loaded`;
    empIdEl.textContent = `${validCount} with valid employeenumber@ups.com`;
    updateESignStatusBadge(null);
  } else {
    const record = appState.rows[appState.currentPreviewIndex];
    const payload = buildESignEmailPayload(record, appState.currentPreviewIndex);

    titleEl.textContent = 'Send Agreement for E-Signature';
    singleFields.style.display = 'flex';
    singleFields.style.flexDirection = 'column';
    singleFields.style.gap = '0.85rem';
    if (markBtn) markBtn.style.display = 'inline-flex';
    if (mailtoBtn) mailtoBtn.style.display = 'inline-flex';

    empNameEl.textContent = payload.employeeName || '-';
    empIdEl.textContent = payload.employeeNumber || 'Missing Employee ID';
    if (linkInput) linkInput.value = payload.esignLink || '';
    emailInput.value = payload.to;
    subjectInput.value = payload.subject;
    bodyInput.value = payload.body;
    updateESignStatusBadge(record);

    if (!payload.employeeNumber) {
      showESignFeedback('Employee Number was not found for this record. Enter the recipient email manually or map Employee_ID in Step 3.', 'warning');
    }
  }

  modal.style.display = 'flex';
  initLucide();
}

function closeESignModal() {
  const modal = document.getElementById('esign-modal');
  if (modal) modal.style.display = 'none';
}

function registerESignEvents() {
  const closeBtn = document.getElementById('btn-close-esign-modal');
  const modal = document.getElementById('esign-modal');
  const mailtoBtn = document.getElementById('btn-trigger-mailto');
  const webhookBtn = document.getElementById('btn-trigger-webhook');
  const markSignedBtn = document.getElementById('btn-mark-esigned');
  const webhookInput = document.getElementById('esign-webhook-url');
  const tsgEmailInput = document.getElementById('esign-tsg-email');
  const copyLinkBtn = document.getElementById('btn-copy-esign-link');
  const downloadHtmlBtn = document.getElementById('btn-download-esign-html');

  const refreshActiveESignLink = () => {
    if (appState.rows.length === 0 || esignBulkMode) return;
    const record = appState.rows[appState.currentPreviewIndex];
    const payload = buildESignEmailPayload(record, appState.currentPreviewIndex);
    const linkInput = document.getElementById('esign-link-input');
    const bodyInput = document.getElementById('esign-email-body');
    if (linkInput) linkInput.value = payload.esignLink;
    if (bodyInput) bodyInput.value = payload.body;
  };

  if (tsgEmailInput) {
    tsgEmailInput.addEventListener('change', () => {
      localStorage.setItem(ESIGN_TSG_EMAIL_STORAGE_KEY, tsgEmailInput.value.trim());
      refreshActiveESignLink();
    });
  }

  if (copyLinkBtn) {
    copyLinkBtn.addEventListener('click', async () => {
      const linkVal = document.getElementById('esign-link-input').value;
      if (!linkVal) return;
      try {
        await navigator.clipboard.writeText(linkVal);
        showESignFeedback('E-Signature link copied to clipboard!', 'success');
      } catch (err) {
        const input = document.getElementById('esign-link-input');
        input.select();
        document.execCommand('copy');
        showESignFeedback('E-Signature link copied!', 'success');
      }
    });
  }

  if (downloadHtmlBtn) {
    downloadHtmlBtn.addEventListener('click', async () => {
      if (appState.rows.length === 0) return;
      downloadHtmlBtn.disabled = true;
      try {
        showESignFeedback('Generating PDF agreement...', 'warning');
        const filename = await triggerAgreementPdfDownload(appState.currentPreviewIndex);
        showESignFeedback(`Downloaded ${filename} for email attachment.`, 'success');
      } catch (err) {
        showESignFeedback(`Failed to generate PDF: ${err.message}`, 'error');
      } finally {
        downloadHtmlBtn.disabled = false;
      }
    });
  }

  if (closeBtn) closeBtn.addEventListener('click', closeESignModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeESignModal();
    });
  }

  if (webhookInput) {
    webhookInput.addEventListener('change', () => {
      localStorage.setItem(ESIGN_WEBHOOK_STORAGE_KEY, webhookInput.value.trim());
      refreshActiveESignLink();
    });
  }

  if (mailtoBtn) {
    mailtoBtn.addEventListener('click', async () => {
      if (appState.rows.length === 0) return;
      const to = document.getElementById('esign-recipient-email').value.trim();
      const subject = document.getElementById('esign-email-subject').value.trim();
      const body = document.getElementById('esign-email-body').value;

      if (!to) {
        showESignFeedback('Please enter a recipient email address (e.g. employeenumber@ups.com).', 'error');
        return;
      }

      const attachChk = document.getElementById('chk-esign-attach');
      let downloadedName = '';
      if (attachChk && attachChk.checked) {
        mailtoBtn.disabled = true;
        try {
          showESignFeedback('Generating PDF agreement for attachment...', 'warning');
          downloadedName = await triggerAgreementPdfDownload(appState.currentPreviewIndex);
        } finally {
          mailtoBtn.disabled = false;
        }
      }

      const mailtoUrl = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = mailtoUrl;

      const record = appState.rows[appState.currentPreviewIndex];
      record.__esignStatus = 'sent';
      record.__esignEmail = to;
      updateESignStatusBadge(record);
      showESignFeedback(
        downloadedName
          ? `Email client opened for ${to}. Downloaded ${downloadedName} — attach it to the email window before sending.`
          : `Email client triggered for ${to}.`,
        'success'
      );
    });
  }

  if (webhookBtn) {
    webhookBtn.addEventListener('click', async () => {
      const webhookUrl = (document.getElementById('esign-webhook-url').value || '').trim();
      localStorage.setItem(ESIGN_WEBHOOK_STORAGE_KEY, webhookUrl);

      if (!webhookUrl) {
        showESignFeedback('Enter an Automated Email Webhook / Power Automate URL above to send silently, or use "Open Email Client" for direct mailto dispatch.', 'warning');
        return;
      }

      webhookBtn.disabled = true;
      const originalText = webhookBtn.innerHTML;
      webhookBtn.innerHTML = '<i data-lucide="loader-2"></i> Sending...';

      try {
        const attachChk = document.getElementById('chk-esign-attach');
        const shouldAttachAgreement = !attachChk || attachChk.checked;
        const extraFileInput = document.getElementById('esign-extra-attachment');
        let extraAttachment = null;
        if (!esignBulkMode && extraFileInput && extraFileInput.files && extraFileInput.files.length > 0) {
          const f = extraFileInput.files[0];
          extraAttachment = {
            filename: f.name,
            contentType: f.type || 'application/octet-stream',
            contentBase64: await readFileAsBase64(f)
          };
        }

        if (esignBulkMode) {
          let sent = 0;
          let skipped = 0;
          for (let i = 0; i < appState.rows.length; i++) {
            const record = appState.rows[i];
            const payload = buildESignEmailPayload(record, i);
            if (!payload.to) {
              skipped++;
              continue;
            }
            payload.attachments = [];
            if (shouldAttachAgreement) {
              const doc = await buildStandaloneAgreementPdf(i);
              payload.attachments.push({
                filename: doc.filename,
                contentType: doc.contentType,
                contentBase64: doc.contentBase64
              });
            }
            const res = await fetch(webhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            });
            if (!res.ok) throw new Error(`HTTP ${res.status} on record ${i + 1}`);
            record.__esignStatus = 'sent';
            record.__esignEmail = payload.to;
            sent++;
          }
          showESignFeedback(`Automated e-signature emails sent: ${sent}. Skipped (missing Employee Number): ${skipped}.`, sent > 0 ? 'success' : 'warning');
        } else {
          const record = appState.rows[appState.currentPreviewIndex];
          const payload = buildESignEmailPayload(record, appState.currentPreviewIndex);
          payload.to = document.getElementById('esign-recipient-email').value.trim();
          payload.subject = document.getElementById('esign-email-subject').value.trim();
          payload.body = document.getElementById('esign-email-body').value;
          payload.attachments = [];
          if (shouldAttachAgreement) {
            const doc = await buildStandaloneAgreementPdf(appState.currentPreviewIndex);
            payload.attachments.push({
              filename: doc.filename,
              contentType: doc.contentType,
              contentBase64: doc.contentBase64
            });
          }
          if (extraAttachment) {
            payload.attachments.push(extraAttachment);
          }

          if (!payload.to) {
            showESignFeedback('Please enter a recipient email address.', 'error');
            return;
          }

          const res = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) throw new Error(`Webhook returned HTTP ${res.status}`);

          record.__esignStatus = 'sent';
          record.__esignEmail = payload.to;
          updateESignStatusBadge(record);
          showESignFeedback(`Automated e-signature email (with ${payload.attachments.length} attachment(s)) sent to ${payload.to}!`, 'success');
        }
      } catch (err) {
        showESignFeedback(`Failed to send via webhook: ${err.message}`, 'error');
      } finally {
        webhookBtn.disabled = false;
        webhookBtn.innerHTML = originalText;
        initLucide();
      }
    });
  }

  if (markSignedBtn) {
    markSignedBtn.addEventListener('click', () => {
      if (appState.rows.length === 0 || esignBulkMode) return;
      const record = appState.rows[appState.currentPreviewIndex];
      const email = (document.getElementById('esign-recipient-email').value || '').trim() || getEmployeeEmailFromRecord(record);

      if (record.__esignStatus === 'signed') {
        delete record.__esignStatus;
        delete record.__esignTimestamp;
        delete record.__esignEmail;
        showESignFeedback('E-Signature stamp removed from agreement.', 'warning');
      } else {
        record.__esignStatus = 'signed';
        record.__esignEmail = email || 'employeenumber@ups.com';
        record.__esignTimestamp = `${getFormattedTodayDate()} ${new Date().toLocaleTimeString()}`;
        showESignFeedback(`Agreement stamped as Electronically Signed by ${record.__esignEmail}.`, 'success');
      }
      updateESignStatusBadge(record);
      updatePreview();
    });
  }
}

function checkAndLaunchESignPortal() {
  if (!window.location.hash || !window.location.hash.startsWith('#esign=')) {
    return false;
  }
  try {
    const token = window.location.hash.slice('#esign='.length);
    const data = decodeESignToken(token);
    const appEl = document.getElementById('app');
    const portalEl = document.getElementById('esign-portal-view');
    if (appEl) appEl.style.display = 'none';
    if (portalEl) portalEl.style.display = 'flex';
    document.body.style.overflow = 'auto';
    document.body.style.height = 'auto';

    appState.assetType = data.t || 'laptop';
    appState.template = data.t === 'desktop'
      ? DEFAULT_DESKTOP_TEMPLATE
      : data.t === 'macbook'
        ? DEFAULT_MACBOOK_TEMPLATE
        : DEFAULT_TEMPLATE;
    if (elements.templateEditor) {
      elements.templateEditor.value = appState.template;
    }
    appState.headers = ['User Name', 'Employee ID', 'AD ID', 'Dept', 'Manager', 'H/O Date', 'Laptop Model', 'Desktop Model', 'MacBook Model', 'Serial Number', 'PC Name', 'Power Adapter', 'Mouse', 'Headset', 'Docking'];
    const record = {
      'User Name': data.u || '',
      'Employee ID': data.id || '',
      'AD ID': data.ad || '',
      'Dept': data.dp || '',
      'Manager': data.mg || '',
      'H/O Date': data.dt || getFormattedTodayDate(),
      'Laptop Model': data.md || '',
      'Desktop Model': data.md || '',
      'MacBook Model': data.md || '',
      'Serial Number': data.sn || '',
      'PC Name': data.pc || '',
      'Power Adapter': data.pa || '',
      'Mouse': data.ms || '',
      'Headset': data.hs || '',
      'Docking': data.dk || ''
    };
    appState.rows = [record];
    parseTemplatePlaceholders();
    autoMapColumns();

    const sheet = document.getElementById('esign-portal-sheet');
    const signerInfo = document.getElementById('esign-portal-signer-info');
    const sigNameInput = document.getElementById('portal-signature-name');
    const agreeChk = document.getElementById('chk-portal-agree');
    const submitBtn = document.getElementById('btn-portal-submit-sign');
    const downloadSignedBtn = document.getElementById('btn-portal-download-signed-pdf');
    const emailTsgBtn = document.getElementById('btn-portal-email-tsg');
    const printBtn = document.getElementById('btn-portal-print');
    const feedback = document.getElementById('portal-sign-feedback');

    if (sheet) sheet.innerHTML = renderDocumentHTML(0) || '';
    if (signerInfo) signerInfo.textContent = `Signing as: ${data.u || 'Employee'} (${data.em || data.id || 'N/A'})`;
    if (sigNameInput) sigNameInput.value = data.u || '';

    // If opened via a signed verification link, render the signed state immediately
    if (data.sb && data.sa) {
      record.__esignStatus = 'signed';
      record.__esignEmail = data.sb;
      record.__esignTimestamp = data.sa;
      if (sheet) sheet.innerHTML = renderDocumentHTML(0) || '';
      if (agreeChk) agreeChk.checked = true;
      if (submitBtn) submitBtn.style.display = 'none';
      if (downloadSignedBtn) downloadSignedBtn.style.display = 'inline-flex';
      if (feedback) {
        feedback.textContent = `Signed electronically by ${data.sb} on ${data.sa}.`;
        feedback.style.display = 'inline';
      }
    }

    if (printBtn) {
      printBtn.addEventListener('click', () => window.print());
    }
    if (downloadSignedBtn) {
      downloadSignedBtn.addEventListener('click', async () => {
        downloadSignedBtn.disabled = true;
        try {
          await triggerAgreementPdfDownload(0);
        } finally {
          downloadSignedBtn.disabled = false;
        }
      });
    }
    if (emailTsgBtn) {
      emailTsgBtn.addEventListener('click', async () => {
        emailTsgBtn.disabled = true;
        try {
          const filename = await triggerAgreementPdfDownload(0);
          const signedLink = buildESignLink(record, 0);
          const tsgTo = data.tsg || '';
          const subj = `SIGNED: IT Asset Agreement - ${data.u || 'Employee'} (${data.id || 'N/A'})`;
          const mailBody = [
            `Hello TSG Team,`,
            ``,
            `I have reviewed and electronically signed my IT Asset Agreement.`,
            `- Employee Name: ${data.u || 'N/A'}`,
            `- Employee Number: ${data.id || 'N/A'}`,
            `- Signed By: ${record.__esignEmail || ''}`,
            `- Signed At: ${record.__esignTimestamp || ''}`,
            ``,
            `View & Download Signed Agreement Copy:`,
            `${signedLink}`,
            ``,
            `(Note: Browser mailto links cannot auto-attach files. If needed, please attach ${filename} from your Downloads folder, or use the signed link above.)`,
            ``,
            `Thank you,`,
            `${data.u || ''}`
          ].join('\n');
          window.location.href = `mailto:${encodeURIComponent(tsgTo)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(mailBody)}`;
        } finally {
          emailTsgBtn.disabled = false;
        }
      });
    }
    if (submitBtn) {
      submitBtn.addEventListener('click', async () => {
        if (!agreeChk.checked) {
          alert('Please check the acknowledgment box before signing.');
          return;
        }
        const typedName = (sigNameInput.value || '').trim();
        if (!typedName) {
          alert('Please type your full name as your electronic signature.');
          return;
        }
        submitBtn.disabled = true;
        record.__esignStatus = 'signed';
        record.__esignEmail = `${typedName} - ${data.em || data.id || 'Employee'}`;
        record.__esignTimestamp = `${getFormattedTodayDate()} ${new Date().toLocaleTimeString()}`;
        if (sheet) sheet.innerHTML = renderDocumentHTML(0) || '';
        if (downloadSignedBtn) downloadSignedBtn.style.display = 'inline-flex';
        if (emailTsgBtn) emailTsgBtn.style.display = 'inline-flex';

        if (data.wh) {
          try {
            if (feedback) {
              feedback.textContent = 'Signed! Sending signed PDF copy to TSG...';
              feedback.style.display = 'inline';
            }
            const signedPdf = await buildStandaloneAgreementPdf(0);
            const signedFilename = signedPdf.filename.replace(/\.pdf$/i, '_SIGNED.pdf');
            await fetch(data.wh, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                event: 'agreement_signed',
                to: data.tsg || '',
                employeeNumber: data.id || '',
                employeeName: data.u || '',
                employeeEmail: data.em || '',
                signedBy: typedName,
                signedAt: record.__esignTimestamp,
                subject: `SIGNED: IT Asset Agreement - ${data.u || 'Employee'} (${data.id || 'N/A'})`,
                attachments: [{
                  filename: signedFilename,
                  contentType: signedPdf.contentType,
                  contentBase64: signedPdf.contentBase64
                }]
              })
            });
            if (feedback) {
              feedback.textContent = `Signed electronically on ${record.__esignTimestamp} and signed PDF copy sent to TSG!`;
            }
            initLucide();
            return;
          } catch (err) {
            console.warn('Webhook signed-copy delivery failed:', err);
          }
        }

        if (feedback) {
          feedback.textContent = `Signed electronically on ${record.__esignTimestamp}. Click "Send Signed Copy to TSG" or "Download Signed PDF" to share your signed copy.`;
          feedback.style.display = 'inline';
        }
        initLucide();
      });
    }
    initLucide();
    return true;
  } catch (err) {
    console.error('Invalid e-sign link:', err);
    return false;
  }
}

window.addEventListener('hashchange', () => {
  checkAndLaunchESignPortal();
});
