"use strict";

(function (root) {
  const MONTHS = {
    enero: 1,
    febrero: 2,
    marzo: 3,
    abril: 4,
    mayo: 5,
    junio: 6,
    julio: 7,
    agosto: 8,
    septiembre: 9,
    setiembre: 9,
    octubre: 10,
    noviembre: 11,
    diciembre: 12
  };

  const NUMBERS = {
    un: 1,
    uno: 1,
    una: 1,
    dos: 2,
    tres: 3,
    cuatro: 4,
    cinco: 5,
    seis: 6,
    siete: 7,
    ocho: 8,
    nueve: 9,
    diez: 10,
    once: 11,
    doce: 12
  };

  const TEMPLATES = [
    {
      match: /mudanza|mudarme|traslad/i,
      name: "Plan de mudanza",
      budget: [
        ["Vivienda y contrato", "Depósito y alquiler inicial", 0.28],
        ["Electrodomésticos", "Electrodomésticos esenciales", 0.30],
        ["Mobiliario", "Mobiliario básico", 0.22],
        ["Logística", "Mudanza e instalaciones", 0.12],
        ["Imprevistos", "Reserva de contingencia", 0.08]
      ]
    },
    {
      match: /viaje|vacacion/i,
      name: "Plan de viaje",
      budget: [
        ["Transporte", "Pasajes y traslados", 0.35],
        ["Hospedaje", "Alojamiento", 0.30],
        ["Alimentación", "Comidas durante el viaje", 0.17],
        ["Actividades", "Paseos y actividades", 0.10],
        ["Imprevistos", "Reserva de contingencia", 0.08]
      ]
    },
    {
      match: /estudio|universidad|curso|colegiatura/i,
      name: "Plan de estudios",
      budget: [
        ["Matrícula", "Inscripción y mensualidades", 0.45],
        ["Materiales", "Libros y materiales", 0.20],
        ["Transporte", "Traslados", 0.15],
        ["Equipo", "Equipo necesario", 0.12],
        ["Imprevistos", "Reserva de contingencia", 0.08]
      ]
    },
    {
      match: /veh[ií]culo|autom[oó]vil|carro|auto\b/i,
      name: "Plan para vehículo",
      budget: [
        ["Compra", "Inicial o pago del vehículo", 0.60],
        ["Trámites", "Impuestos y trámites", 0.15],
        ["Seguro", "Seguro inicial", 0.10],
        ["Mantenimiento", "Mantenimiento inicial", 0.07],
        ["Imprevistos", "Reserva de contingencia", 0.08]
      ]
    },
    {
      match: /casa|vivienda|hogar/i,
      name: "Plan para el hogar",
      budget: [
        ["Inicial", "Pago inicial o depósito", 0.50],
        ["Mobiliario", "Muebles esenciales", 0.20],
        ["Equipamiento", "Equipamiento del hogar", 0.15],
        ["Trámites", "Gastos de instalación y trámites", 0.07],
        ["Imprevistos", "Reserva de contingencia", 0.08]
      ]
    }
  ];

  function parseCount(value) {
    const numeric = Number(value);
    return Number.isInteger(numeric) ? numeric : NUMBERS[String(value).toLowerCase()];
  }

  function parseMoney(value) {
    const amount = Number(String(value).replace(/[^\d]/g, ""));
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw new Error("Indica un presupuesto total mayor que cero, por ejemplo RD$235,000.");
    }
    return amount;
  }

  function findGoal(text) {
    const labeledAmount = text.match(/(?:presupuesto|meta(?:\s+total)?|objetivo)\s*(?:total\s*)?(?:de|:)?\s*(?:(?:RD\s*\$|US\s*\$|DOP|USD|\$)\s*)?([\d][\d.,]*)/i);
    const currencyAmount = text.match(/(?:RD\s*\$|US\s*\$|DOP|USD|\$)\s*([\d][\d.,]*)/i);
    const amount = labeledAmount || currencyAmount;
    if (!amount) {
      throw new Error("Incluye el presupuesto total, por ejemplo: RD$235,000.");
    }
    return parseMoney(amount[1]);
  }

  function findSaved(text) {
    const match = text.match(/(?:ahorrad[oa]s?|guardad[oa]s?|ya tengo)\s*(?:de|:)?\s*(?:RD\s*\$|US\s*\$|DOP|USD|\$)?\s*([\d][\d.,]*)/i);
    return match ? Number(match[1].replace(/[^\d]/g, "")) || 0 : 0;
  }

  function findCurrency(text) {
    if (/US\s*\$|USD|d[oó]lares?/i.test(text)) return "$";
    if (/RD\s*\$|DOP|pesos dominicanos/i.test(text)) return "RD$";
    if (/\$/.test(text)) return "$";
    return "RD$";
  }

  function findLocation(text) {
    const match = text.match(/\ben\s+([^,.;]+?)(?=\s+(?:para|con|presupuesto|meta|ahorro|durante)\b|[,.;]|$)/i);
    return match ? match[1].trim().slice(0, 80) : "Por definir";
  }

  function findGoalDate(text) {
    const numericDate = text.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])\b/);
    if (numericDate) return { year: Number(numericDate[1]), month: Number(numericDate[2]) };
    const monthNames = Object.keys(MONTHS).join("|");
    const namedDate = text.match(new RegExp(`\\b(${monthNames})\\s+(?:de\\s+)?(20\\d{2})\\b`, "i"));
    if (!namedDate) return null;
    return { year: Number(namedDate[2]), month: MONTHS[namedDate[1].toLowerCase()] };
  }

  function findMonths(text) {
    const match = text.match(/\b(\d{1,2}|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\s+(?:mes(?:es)?|months?)\b/i);
    return match ? parseCount(match[1]) : null;
  }

  function findParticipantCount(text) {
    const match = text.match(/\b(\d{1,2}|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\s+(?:participantes?|personas?)\b/i);
    if (match) return parseCount(match[1]);
    return /mi pareja y yo/i.test(text) ? 2 : 1;
  }

  function monthString(year, month) {
    return `${year}-${String(month).padStart(2, "0")}`;
  }

  function makeBudget(goal, categories) {
    let allocated = 0;
    return categories.map(([category, item, share], index) => {
      const estimated = index === categories.length - 1
        ? goal - allocated
        : Math.floor(goal * share);
      allocated += estimated;
      return { category, item, estimated, real: 0, status: "Pendiente" };
    });
  }

  function generatePlanFromDescription(description, now = new Date()) {
    const text = String(description || "").trim();
    if (!text) throw new Error("Describe tu meta para generar un plan.");

    const goal = findGoal(text);
    const saved = findSaved(text);
    const requestedMonths = findMonths(text);
    const currentDate = new Date(now);
    if (Number.isNaN(currentDate.getTime())) throw new Error("La fecha actual no es válida.");
    const currentMonth = currentDate.getUTCFullYear() * 12 + currentDate.getUTCMonth();
    const requestedDate = findGoalDate(text);
    let goalYear;
    let goalMonth;

    if (requestedDate) {
      goalYear = requestedDate.year;
      goalMonth = requestedDate.month;
    } else {
      const months = requestedMonths || 6;
      const goalDate = new Date(Date.UTC(currentDate.getUTCFullYear(), currentDate.getUTCMonth() + months, 1));
      goalYear = goalDate.getUTCFullYear();
      goalMonth = goalDate.getUTCMonth() + 1;
    }

    const targetMonth = goalYear * 12 + goalMonth - 1;
    if (targetMonth < currentMonth) {
      throw new Error("La fecha objetivo debe ser este mes o una fecha futura.");
    }

    const months = requestedMonths || Math.max(1, targetMonth - currentMonth);
    if (months < 1 || months > 120) {
      throw new Error("El plazo debe estar entre 1 y 120 meses.");
    }

    const participantCount = findParticipantCount(text);
    if (participantCount < 1 || participantCount > 20) {
      throw new Error("El plan debe tener entre 1 y 20 participantes.");
    }

    const template = TEMPLATES.find(item => item.match.test(text));
    const categories = template?.budget || [
      ["Meta", "Ahorro para la meta", 0.60],
      ["Gastos previstos", "Costos principales", 0.25],
      ["Imprevistos", "Reserva de contingencia", 0.15]
    ];
    const remaining = Math.max(0, goal - saved);
    const base = Math.floor(remaining / months);
    const remainder = remaining - base * months;
    const firstMonth = new Date(Date.UTC(goalYear, goalMonth - 1 - (months - 1), 1));

    return {
      name: template?.name || "Plan de ahorro",
      goalDate: monthString(goalYear, goalMonth),
      location: findLocation(text),
      currency: findCurrency(text),
      goal,
      saved,
      months,
      participants: Array.from({ length: participantCount }, (_, index) => ({
        name: `Participante ${index + 1}`,
        saved: 0
      })),
      budget: makeBudget(goal, categories),
      schedule: Array.from({ length: months }, (_, index) => {
        const month = new Date(Date.UTC(firstMonth.getUTCFullYear(), firstMonth.getUTCMonth() + index, 1));
        return {
          month: monthString(month.getUTCFullYear(), month.getUTCMonth() + 1),
          amount: base + (index === months - 1 ? remainder : 0),
          contributed: 0,
          note: index === months - 1 ? "Mes objetivo" : index === 0 ? "Inicio del plan" : "Aporte mensual"
        };
      }),
      emergency: { goal: Math.round(goal * 0.1), saved: 0, used: 0 }
    };
  }

  root.generatePlanFromDescription = generatePlanFromDescription;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = generatePlanFromDescription;
  }
})(globalThis);
