const ATTIO_API = "https://api.attio.com/v2";

function headers() {
  return {
    Authorization: `Bearer ${process.env.ATTIO_API_KEY}`,
    "Content-Type": "application/json",
  };
}

export interface ClientContext {
  name: string | null;
  company: string | null;
  dealStage: string | null;
  notes: string[];
  recentInteractions: string[];
}

export async function getClientContext(email: string): Promise<ClientContext> {
  try {
    // Search for the person by email
    const personRes = await fetch(`${ATTIO_API}/objects/people/records/query`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        filter: {
          email_addresses: { contains: email },
        },
      }),
    });

    if (!personRes.ok) {
      console.warn("Attio person lookup failed:", personRes.status);
      return emptyContext();
    }

    const personData = await personRes.json();
    const person = personData.data?.[0];
    if (!person) return emptyContext();

    const name = person.values?.name?.[0]?.full_name || null;

    // Get company
    const companyRef = person.values?.company?.[0];
    let company: string | null = null;
    if (companyRef?.record_id) {
      const companyRes = await fetch(
        `${ATTIO_API}/objects/companies/records/${companyRef.record_id}`,
        { headers: headers() }
      );
      if (companyRes.ok) {
        const companyData = await companyRes.json();
        company = companyData.data?.values?.name?.[0]?.value || null;
      }
    }

    // Get deals related to this person
    let dealStage: string | null = null;
    const dealsRes = await fetch(`${ATTIO_API}/objects/deals/records/query`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        filter: {
          associated_people: { contains: person.id?.record_id },
        },
        sorts: [{ attribute: "created_at", direction: "desc" }],
        limit: 1,
      }),
    });
    if (dealsRes.ok) {
      const dealsData = await dealsRes.json();
      dealStage = dealsData.data?.[0]?.values?.stage?.[0]?.status?.title || null;
    }

    // Get notes
    const notesRes = await fetch(`${ATTIO_API}/notes?parent_object=people&parent_record_id=${person.id?.record_id}&limit=5`, {
      headers: headers(),
    });
    const notes: string[] = [];
    if (notesRes.ok) {
      const notesData = await notesRes.json();
      for (const note of notesData.data || []) {
        if (note.title) notes.push(note.title);
      }
    }

    return {
      name,
      company,
      dealStage,
      notes,
      recentInteractions: [],
    };
  } catch (err) {
    console.error("Attio context fetch error:", err);
    return emptyContext();
  }
}

function emptyContext(): ClientContext {
  return { name: null, company: null, dealStage: null, notes: [], recentInteractions: [] };
}
